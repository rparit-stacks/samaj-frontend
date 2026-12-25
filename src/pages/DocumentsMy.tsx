import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptySearch, EmptyState } from "@/components/ui/empty-state";
import { ArrowLeft, FileText, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { documentsApi, type DocumentDto } from "@/lib/api";
import { DocumentViewerDialog } from "@/components/dialogs/DocumentViewerDialog";
import { DocumentListSkeleton, DocumentRow } from "@/components/documents/DocumentParts";
import { UploadDocumentDialog } from "@/components/documents/UploadDocumentDialog";
import { DOC_CATEGORIES } from "@/components/documents/doc-utils";

export default function DocumentsMy() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selected, setSelected] = useState<DocumentDto | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const query = useQuery({
    queryKey: ["documents", "me"],
    queryFn: documentsApi.listMine,
  });
  const documents = query.data ?? [];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter(
      (d) =>
        (!q || d.title.toLowerCase().includes(q)) &&
        (selectedCategory === "all" || d.category.toLowerCase() === selectedCategory),
    );
  }, [documents, searchQuery, selectedCategory]);

  return (
    <AppLayout
      title="My documents"
      backTo="/documents"
      pullToRefresh={async () => {
        await queryClient.refetchQueries({ queryKey: ["documents"] });
      }}
    >
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Button variant="ghost" asChild className="press -ml-3 mb-1 hidden min-h-11 gap-2 md:inline-flex">
              <Link to="/documents">
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Documents
              </Link>
            </Button>
            <h1 className="text-2xl font-bold md:text-3xl">My documents</h1>
            <p className="text-muted-foreground">
              You always see your own files. Admins review each upload before it is listed publicly.
            </p>
          </div>
          <Button onClick={() => setUploadOpen(true)} className="press min-h-11 gap-2">
            <Plus className="h-4 w-4" aria-hidden />
            Upload
          </Button>
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search your documents"
            placeholder="Search your documents"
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
        ) : documents.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card shadow-card">
            <EmptyState
              icon={<FileText className="h-8 w-8 text-primary" />}
              title="You haven't uploaded anything yet"
              description="Upload a document and track its review status here."
              action={{ label: "Upload a document", onClick: () => setUploadOpen(true) }}
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card shadow-card">
            <EmptySearch
              onClear={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {filtered.map((doc, i) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                index={i}
                showStatus
                onView={() => {
                  setSelected(doc);
                  setViewerOpen(true);
                }}
              />
            ))}
          </ul>
        )}
      </div>

      <DocumentViewerDialog open={viewerOpen} onOpenChange={setViewerOpen} document={selected} />
      <UploadDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </AppLayout>
  );
}
