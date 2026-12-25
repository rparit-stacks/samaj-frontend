import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/ui/error-state";
import { EmptySearch, EmptyState } from "@/components/ui/empty-state";
import { FileText, FolderOpen, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { documentsApi, type DocumentDto } from "@/lib/api";
import { DocumentViewerDialog } from "@/components/dialogs/DocumentViewerDialog";
import { DocumentListSkeleton, DocumentRow } from "@/components/documents/DocumentParts";
import { UploadDocumentDialog } from "@/components/documents/UploadDocumentDialog";
import { DOC_CATEGORIES, categoryLabel } from "@/components/documents/doc-utils";

type SortOption = "dateDesc" | "dateAsc" | "downloadsDesc" | "nameAsc";

const SORTERS: Record<SortOption, (a: DocumentDto, b: DocumentDto) => number> = {
  dateDesc: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  dateAsc: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  downloadsDesc: (a, b) => b.downloadCount - a.downloadCount,
  nameAsc: (a, b) => a.title.localeCompare(b.title),
};

export default function Documents() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("dateDesc");
  const [selected, setSelected] = useState<DocumentDto | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const search = useDebouncedValue(searchQuery.trim(), 350);

  const query = useQuery({
    queryKey: ["documents", search || undefined, selectedCategory !== "all" ? selectedCategory : undefined],
    queryFn: () =>
      documentsApi.list({
        search: search || undefined,
        category: selectedCategory !== "all" ? selectedCategory : undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const documents = query.data ?? [];

  const sorted = useMemo(() => [...documents].sort(SORTERS[sortBy]), [documents, sortBy]);

  // Group by category only when browsing everything.
  const groups = useMemo(() => {
    if (selectedCategory !== "all") return [{ key: "all", label: "", items: sorted }];
    const map = new Map<string, DocumentDto[]>();
    for (const d of sorted) {
      const k = (d.category || "other").toLowerCase();
      map.set(k, [...(map.get(k) ?? []), d]);
    }
    const order = DOC_CATEGORIES.map((c) => c.id);
    return [...map.entries()]
      .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
      .map(([key, items]) => ({ key, label: categoryLabel(key), items }));
  }, [sorted, selectedCategory]);

  const openDoc = (doc: DocumentDto) => {
    setSelected(doc);
    setViewerOpen(true);
  };

  const filtersActive = !!search || selectedCategory !== "all";
  let rowIndex = 0;

  return (
    <AppLayout
      title="Documents"
      pullToRefresh={async () => {
        await queryClient.refetchQueries({ queryKey: ["documents"] });
      }}
    >
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Documents</h1>
            <p className="text-muted-foreground">Official forms, notices and resources</p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Button variant="outline" asChild className="press min-h-11 gap-2">
              <Link to="/documents/me">
                <FolderOpen className="h-4 w-4" aria-hidden />
                My documents
              </Link>
            </Button>
            <Button onClick={() => setUploadOpen(true)} className="press min-h-11 gap-2">
              <Plus className="h-4 w-4" aria-hidden />
              Upload
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label="Search documents"
              placeholder="Search documents"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 pr-11"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="press absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
            <SelectTrigger aria-label="Sort documents" className="md:w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dateDesc">Newest first</SelectItem>
              <SelectItem value="dateAsc">Oldest first</SelectItem>
              <SelectItem value="downloadsDesc">Most downloads</SelectItem>
              <SelectItem value="nameAsc">Name A to Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter by category">
          {[{ id: "all", label: "All" }, ...DOC_CATEGORIES].map((c) => {
            const active = selectedCategory === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(c.id)}
                className={cn(
                  "press min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {query.isLoading ? (
          <DocumentListSkeleton />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isRefetching} />
        ) : sorted.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card shadow-card">
            {filtersActive ? (
              <EmptySearch
                onClear={() => {
                  setSearchQuery("");
                  setSelectedCategory("all");
                }}
              />
            ) : (
              <EmptyState
                icon={<FileText className="h-8 w-8 text-primary" />}
                title="No documents yet"
                description="Approved forms, notices and resources will be listed here."
                action={{ label: "Upload a document", onClick: () => setUploadOpen(true) }}
              />
            )}
          </div>
        ) : (
          <div className={cn("space-y-6 transition-opacity", query.isPlaceholderData && "opacity-60")}>
            {groups.map((g) => (
              <section key={g.key} className="space-y-3">
                {g.label && (
                  <h2 className="flex items-baseline gap-2 text-lg font-bold">
                    {g.label}
                    <span className="text-sm font-medium text-muted-foreground">{g.items.length}</span>
                  </h2>
                )}
                <ul className="space-y-3">
                  {g.items.map((doc) => (
                    <DocumentRow key={doc.id} doc={doc} index={rowIndex++} onView={() => openDoc(doc)} showCategory={false} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      <DocumentViewerDialog open={viewerOpen} onOpenChange={setViewerOpen} document={selected} />
      <UploadDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </AppLayout>
  );
}
