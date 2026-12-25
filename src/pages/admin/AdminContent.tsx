import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileText, Newspaper, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, StatusChip } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { adminNewsApi, adminDocumentsApi, type NewsCategory, type NewsItem } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

export default function AdminContent() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [searchQuery, setSearchQuery] = useState("");
  const [editItem, setEditItem] = useState<NewsItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const newsQuery = useQuery({
    queryKey: ["admin", "news", "list"],
    queryFn: () => adminNewsApi.list({ page: 0, size: 100 }),
  });
  const newsPage = newsQuery.data;

  const { data: newsCategories } = useQuery({
    queryKey: ["admin", "news", "categories"],
    queryFn: () => adminNewsApi.listCategories(),
  });

  const { data: pendingDocs, isLoading: pendingDocsLoading, isError: pendingDocsError } = useQuery({
    queryKey: ["admin", "documents", "pending"],
    queryFn: adminDocumentsApi.listPending,
  });

  const invalidateNews = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "news"] });
    queryClient.invalidateQueries({ queryKey: ["news"] });
  };

  const pinMutation = useMutation({
    mutationFn: ({ id, pin }: { id: number; pin: boolean }) => (pin ? adminNewsApi.pin(id) : adminNewsApi.unpin(id)),
    onSuccess: () => {
      invalidateNews();
      toast.success("Pin status updated");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminNewsApi.delete(id),
    onSuccess: () => {
      invalidateNews();
      toast.success("Article deleted");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: { title: string; summary: string; categoryId: number } }) =>
      adminNewsApi.update(id, body),
    onSuccess: () => {
      invalidateNews();
      setEditItem(null);
      toast.success("Article updated");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const filteredNews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = newsPage?.content ?? [];
    if (!q) return list;
    return list.filter(
      (n) =>
        (n.title ?? "").toLowerCase().includes(q) ||
        (n.summary ?? "").toLowerCase().includes(q) ||
        (n.content ?? "").toLowerCase().includes(q),
    );
  }, [newsPage, searchQuery]);

  const openEdit = (item: NewsItem) => {
    setEditItem(item);
    setEditTitle(item.title);
    setEditSummary(item.summary ?? "");
    setEditCategoryId(String(item.categoryId ?? ""));
    setFormError(null);
  };

  const dirty =
    !!editItem &&
    (editTitle !== editItem.title ||
      editSummary !== (editItem.summary ?? "") ||
      editCategoryId !== String(editItem.categoryId ?? ""));

  const saveEdit = () => {
    if (!editItem) return;
    const cat = Number(editCategoryId);
    if (!editTitle.trim() || !Number.isFinite(cat) || cat < 1) {
      setFormError("Title and category are required.");
      return;
    }
    setFormError(null);
    updateMutation.mutate({
      id: editItem.id,
      body: { title: editTitle.trim(), summary: editSummary.trim(), categoryId: cat },
    });
  };

  const askDelete = async (item: NewsItem) => {
    const ok = await confirm({
      title: "Delete this article?",
      description: `"${item.title}" will be removed for everyone. This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(item.id);
  };

  const rowActions = (item: NewsItem) => (
    <div className="flex items-center gap-1">
      <Button asChild variant="ghost" size="icon" className="press h-11 w-11" aria-label={`View ${item.title}`}>
        <Link to={`/news/${item.id}`}><Eye className="h-4 w-4" /></Link>
      </Button>
      <Button variant="ghost" size="icon" className="press h-11 w-11" aria-label={`Edit ${item.title}`} onClick={() => openEdit(item)}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="press h-11 w-11"
        aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
        disabled={pinMutation.isPending}
        onClick={() => pinMutation.mutate({ id: item.id, pin: !item.pinned })}
      >
        {item.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="press h-11 w-11 text-destructive"
        aria-label={`Delete ${item.title}`}
        disabled={deleteMutation.isPending}
        onClick={() => askDelete(item)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <AdminLayout>
      <AdminPageHeader
        title="News & content"
        description="Publish news articles and review the document approval queue."
        actions={
          <Button asChild className="press min-h-11">
            <Link to="/admin/news/new"><Plus className="mr-2 h-4 w-4" /> Create news</Link>
          </Button>
        }
      />

      <Tabs defaultValue="news" className="space-y-4">
        <TabsList className="h-auto w-full justify-start gap-1 rounded-xl p-1 sm:w-auto">
          <TabsTrigger value="news" className="min-h-10 flex-1 gap-2 sm:flex-none">
            <Newspaper className="h-4 w-4" aria-hidden /> News
          </TabsTrigger>
          <TabsTrigger value="documents" className="min-h-10 flex-1 gap-2 sm:flex-none">
            <FileText className="h-4 w-4" aria-hidden /> Documents
            {!pendingDocsLoading && !pendingDocsError && (pendingDocs?.length ?? 0) > 0 ? ` (${pendingDocs?.length})` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="news" className="mt-0">
          <AdminFilterBar search={searchQuery} onSearchChange={setSearchQuery} searchPlaceholder="Search news" />
          {newsQuery.isLoading ? (
            <AdminListSkeleton />
          ) : newsQuery.isError ? (
            <ErrorState error={newsQuery.error} onRetry={() => newsQuery.refetch()} retrying={newsQuery.isRefetching} />
          ) : filteredNews.length === 0 ? (
            <EmptyState
              icon="news"
              title={searchQuery ? "No matching articles" : "No news yet"}
              description={searchQuery ? "Try a different search." : "Create the first article to show it on the member home screen."}
              action={searchQuery ? { label: "Clear search", onClick: () => setSearchQuery("") } : undefined}
            />
          ) : (
            <>
              {/* Phones: stacked cards */}
              <ul className="space-y-3 md:hidden">
                {filteredNews.map((item, i) => (
                  <li key={item.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <p className="font-semibold text-foreground">{item.title}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span>{item.categoryName || "Uncategorised"}</span>
                      {item.pinned && <StatusChip label="Pinned" tone="primary" />}
                    </div>
                    <div className="-mb-1 mt-2 flex justify-end">{rowActions(item)}</div>
                  </li>
                ))}
              </ul>
              {/* Desktop: table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left text-muted-foreground">
                    <tr>
                      <th scope="col" className="p-4 font-medium">Title</th>
                      <th scope="col" className="p-4 font-medium">Category</th>
                      <th scope="col" className="p-4 font-medium">Status</th>
                      <th scope="col" className="p-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredNews.map((item) => (
                      <tr key={item.id} className="border-t border-border/60">
                        <td className="p-4 font-medium text-foreground">{item.title}</td>
                        <td className="p-4 text-muted-foreground">{item.categoryName || "Uncategorised"}</td>
                        <td className="p-4">{item.pinned ? <StatusChip label="Pinned" tone="primary" /> : <StatusChip label="Standard" />}</td>
                        <td className="p-4"><div className="flex justify-end">{rowActions(item)}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="documents" className="mt-0">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">Document approvals</p>
                <p className="mt-1 text-sm text-muted-foreground" role="status">
                  {pendingDocsLoading
                    ? "Checking the queue…"
                    : pendingDocsError
                      ? "Could not load the approval queue. Open the review page to try again."
                      : `${pendingDocs?.length ?? 0} document(s) waiting for approval.`}
                </p>
              </div>
              <Button asChild className="press min-h-11">
                <Link to="/admin/documents">Review and approve</Link>
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <AdminFormSheet
        open={editItem != null}
        onOpenChange={(o) => !o && setEditItem(null)}
        title="Edit article"
        description="Change the title, summary or category. Use Create news for a new article."
        onSubmit={saveEdit}
        saving={updateMutation.isPending}
        dirty={dirty}
      >
        <div className="space-y-2">
          <Label htmlFor="edit-title">Title</Label>
          <Input id="edit-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} aria-invalid={!!formError && !editTitle.trim()} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-summary">Summary (optional)</Label>
          <Input id="edit-summary" value={editSummary} onChange={(e) => setEditSummary(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-cat">Category</Label>
          <Select value={editCategoryId || undefined} onValueChange={setEditCategoryId}>
            <SelectTrigger id="edit-cat"><SelectValue placeholder="Select category" /></SelectTrigger>
            <SelectContent>
              {(newsCategories ?? []).map((c: NewsCategory) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}
