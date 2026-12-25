import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFileField, AdminFormSkeleton } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { adminNewsApi, adminCloudApi, type NewsCategory } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

export default function AdminNewsCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState(true);
  const [publishedAtLocal, setPublishedAtLocal] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: ["admin", "news", "categories"],
    queryFn: () => adminNewsApi.listCategories(),
  });
  const categories = categoriesQuery.data;

  const dirty = !saved && !!(title || summary || content || categoryId || imageUrl || publishedAtLocal || pinned || !active);

  const leave = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "Discard this article?",
        description: "You have unsaved changes. If you leave now they will be lost.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        destructive: true,
      });
      if (!ok) return;
    }
    navigate("/admin/content");
  };

  const createCategoryMutation = useMutation({
    mutationFn: () => {
      const name = newCategoryName.trim();
      if (!name) return Promise.reject(new Error("Category name is required"));
      return adminNewsApi.createCategory({ name, slug: newCategorySlug.trim() || undefined });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "news", "categories"] });
      setNewCategoryName("");
      setNewCategorySlug("");
      setShowCategoryForm(false);
      setCategoryId(String(created.id));
      toast.success("Category created and selected");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const missing = {
    title: !title.trim(),
    summary: !summary.trim(),
    content: !content.trim(),
    category: !Number.isFinite(Number(categoryId)) || categoryId === "",
  };
  const invalid = Object.values(missing).some(Boolean);

  const createMutation = useMutation({
    mutationFn: () => {
      const publishedAt = publishedAtLocal.trim() === "" ? null : new Date(publishedAtLocal).toISOString();
      return adminNewsApi.create({
        title: title.trim(),
        summary: summary.trim(),
        content: content.trim(),
        categoryId: Number(categoryId),
        imageUrl: imageUrl.trim() === "" ? null : imageUrl.trim(),
        pinned,
        active,
        publishedAt,
      });
    },
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["admin", "news"] });
      queryClient.invalidateQueries({ queryKey: ["news"] });
      toast.success("Article created");
      setTimeout(() => navigate("/admin/content"), 0);
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const submit = () => {
    setSubmitted(true);
    if (invalid) {
      toast.error("Please fill the highlighted fields");
      return;
    }
    createMutation.mutate();
  };

  const err = (show: boolean, text: string) => (show ? <p role="alert" className="text-sm text-destructive">{text}</p> : null);

  return (
    <AdminLayout>
      <div className="mx-auto max-w-2xl">
        <Button type="button" variant="ghost" className="press -ml-3 mb-2 min-h-11 text-muted-foreground" onClick={leave}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to content
        </Button>
        <AdminPageHeader title="Create news" description="Write the article, choose a category, then publish now or schedule it." />

        <form
          onSubmit={(e) => { e.preventDefault(); submit(); }}
          noValidate
          className="space-y-6 pb-24"
        >
          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Article</h2>
            <div className="space-y-2">
              <Label htmlFor="n-title">Title</Label>
              <Input id="n-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={submitted && missing.title} />
              {err(submitted && missing.title, "Enter a title.")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="n-summary">Summary</Label>
              <Input id="n-summary" value={summary} onChange={(e) => setSummary(e.target.value)} aria-invalid={submitted && missing.summary} />
              <p className="text-sm text-muted-foreground">One or two lines shown in the news list.</p>
              {err(submitted && missing.summary, "Enter a short summary.")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="n-body">Body</Label>
              <Textarea id="n-body" value={content} onChange={(e) => setContent(e.target.value)} rows={10} aria-invalid={submitted && missing.content} />
              {err(submitted && missing.content, "Write the article body.")}
            </div>
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Category and image</h2>
            {categoriesQuery.isLoading ? (
              <AdminFormSkeleton fields={1} />
            ) : categoriesQuery.isError ? (
              <ErrorState compact error={categoriesQuery.error} onRetry={() => categoriesQuery.refetch()} retrying={categoriesQuery.isRefetching} />
            ) : (
              <div className="space-y-2">
                <Label htmlFor="n-cat">Category</Label>
                <Select value={categoryId || undefined} onValueChange={setCategoryId}>
                  <SelectTrigger id="n-cat" aria-invalid={submitted && missing.category}>
                    <SelectValue placeholder={(categories ?? []).length ? "Select category" : "No categories yet, add one below"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(categories ?? []).map((c: NewsCategory) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {err(submitted && missing.category, "Choose a category.")}
                {!showCategoryForm && (
                  <Button type="button" variant="outline" className="press min-h-11" onClick={() => setShowCategoryForm(true)}>
                    <Plus className="mr-2 h-4 w-4" /> New category
                  </Button>
                )}
              </div>
            )}

            {showCategoryForm && (
              <div className="space-y-4 rounded-xl border border-dashed border-border p-4">
                <div className="space-y-2">
                  <Label htmlFor="nc-name">Category name</Label>
                  <Input id="nc-name" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="e.g. Announcements" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nc-slug">Slug (optional)</Label>
                  <Input id="nc-slug" value={newCategorySlug} onChange={(e) => setNewCategorySlug(e.target.value)} placeholder="e.g. announcements" />
                  <p className="text-sm text-muted-foreground">Generated from the name when left empty.</p>
                </div>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" className="press min-h-11" onClick={() => setShowCategoryForm(false)} disabled={createCategoryMutation.isPending}>Cancel</Button>
                  <Button type="button" className="press min-h-11" disabled={createCategoryMutation.isPending || !newCategoryName.trim()} onClick={() => createCategoryMutation.mutate()}>
                    {createCategoryMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Add category
                  </Button>
                </div>
              </div>
            )}

            <AdminFileField
              id="news-hero-image"
              label="Hero image"
              helper="Cover image for the news list and article page."
              kind="image"
              value={imageUrl}
              onChange={setImageUrl}
              onUpload={async (file) => (await adminCloudApi.uploadToFolder("news", file)).url}
            />
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Publishing</h2>
            <div className="space-y-2">
              <Label htmlFor="n-date">Publish date (optional)</Label>
              <Input id="n-date" type="datetime-local" value={publishedAtLocal} onChange={(e) => setPublishedAtLocal(e.target.value)} />
              <p className="text-sm text-muted-foreground">Leave empty to publish immediately.</p>
            </div>
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border px-4">
              <span>
                <span className="block text-sm font-medium">Pin to top</span>
                <span className="block text-sm text-muted-foreground">Pinned articles appear first.</span>
              </span>
              <input type="checkbox" className="h-5 w-5 accent-primary" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            </label>
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border px-4">
              <span>
                <span className="block text-sm font-medium">Visible to members</span>
                <span className="block text-sm text-muted-foreground">Turn off to save without showing it.</span>
              </span>
              <input type="checkbox" className="h-5 w-5 accent-primary" checked={active} onChange={(e) => setActive(e.target.checked)} />
            </label>
          </section>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:left-64">
            <div className="mx-auto flex max-w-2xl flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="press min-h-12 sm:min-h-10" onClick={leave} disabled={createMutation.isPending}>Cancel</Button>
              <Button type="submit" className="press min-h-12 sm:min-h-10" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create article
              </Button>
            </div>
          </div>
        </form>
      </div>
      {confirmDialog}
    </AdminLayout>
  );
}
