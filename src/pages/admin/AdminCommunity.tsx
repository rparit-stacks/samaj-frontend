import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Flag, Heart, Loader2, MessageSquare, Pencil, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, StatusChip } from "@/components/admin/kit";
import { UserQuickProfileDialog } from "@/components/admin/UserQuickProfileDialog";
import { adminCommunityApi, type CommunityPost } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ImageLightbox } from "@/components/ImageLightbox";

const ALL_TAGS = "__all__";

function initialsOf(name?: string | null): string {
  const v = (name ?? "").trim();
  if (!v) return "M";
  return v.split(" ").filter(Boolean).map((n) => n[0]!).join("").toUpperCase().slice(0, 2);
}

const when = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

export default function AdminCommunity() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string>(ALL_TAGS);
  const [edit, setEdit] = useState<CommunityPost | null>(null);
  const [editContent, setEditContent] = useState("");
  const [newTag, setNewTag] = useState("");
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

  const tagsQuery = useQuery({
    queryKey: ["community", "tags", "top"],
    queryFn: () => adminCommunityApi.topTags(50),
  });
  const tags = tagsQuery.data;
  const activeTag = tag === ALL_TAGS ? "" : tag;

  const postsQuery = useQuery({
    queryKey: ["admin", "community", "posts", { q, tag: activeTag }],
    queryFn: () => adminCommunityApi.listPosts({ page: 0, size: 30, q: q || undefined, tag: activeTag || undefined }),
  });

  const reportsQuery = useQuery({
    queryKey: ["admin", "community", "reports"],
    queryFn: () => adminCommunityApi.listReports({ page: 0, size: 30, status: "OPEN" }),
  });

  const deletePostMutation = useMutation({
    mutationFn: async (id: number) => adminCommunityApi.deletePost(id),
    onSuccess: async () => {
      toast.success("Post deleted");
      await qc.invalidateQueries({ queryKey: ["admin", "community", "posts"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const updatePostMutation = useMutation({
    mutationFn: async () => {
      if (!edit) return;
      await adminCommunityApi.updatePost(edit.id, { content: editContent });
    },
    onSuccess: async () => {
      toast.success("Post updated");
      setEdit(null);
      await qc.invalidateQueries({ queryKey: ["admin", "community", "posts"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const createTagMutation = useMutation({
    mutationFn: async () => adminCommunityApi.createTag(newTag.trim()),
    onSuccess: async () => {
      toast.success("Tag created");
      setNewTag("");
      await qc.invalidateQueries({ queryKey: ["community", "tags", "top"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteTagMutation = useMutation({
    mutationFn: (id: number) => adminCommunityApi.deleteTag(id),
    onSuccess: async () => {
      toast.success("Tag deleted");
      await qc.invalidateQueries({ queryKey: ["community", "tags", "top"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const reviewReportMutation = useMutation({
    mutationFn: async (p: { id: number; status: "RESOLVED" | "DISMISSED" }) => adminCommunityApi.reviewReport(p.id, p.status),
    onSuccess: async () => {
      toast.success("Report reviewed");
      await qc.invalidateQueries({ queryKey: ["admin", "community", "reports"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const posts = postsQuery.data?.content ?? [];
  const openReports = reportsQuery.data?.content ?? [];

  const askDeletePost = async (p: CommunityPost) => {
    const ok = await confirm({
      title: "Delete this post?",
      description: `The post by ${p.authorDisplayName || "this member"} and its comments will be removed. This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deletePostMutation.mutate(p.id);
  };

  const askDeleteTag = async (id: number, name: string) => {
    const ok = await confirm({ title: `Delete tag "${name}"?`, description: "This cannot be undone.", confirmLabel: "Delete", destructive: true });
    if (ok) deleteTagMutation.mutate(id);
  };

  return (
    <AdminLayout>
      <AdminPageHeader title="Community" description="Moderate posts, handle reports and manage tags." />

      <Tabs defaultValue="posts" className="space-y-4">
        <TabsList className="h-auto w-full justify-start gap-1 rounded-xl p-1 sm:w-auto">
          <TabsTrigger value="posts" className="min-h-10 flex-1 sm:flex-none">Posts</TabsTrigger>
          <TabsTrigger value="reports" className="min-h-10 flex-1 gap-2 sm:flex-none">
            <Flag className="h-4 w-4" aria-hidden /> Reports{openReports.length > 0 ? ` (${openReports.length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="tags" className="min-h-10 flex-1 gap-2 sm:flex-none">
            <Tags className="h-4 w-4" aria-hidden /> Tags
          </TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="mt-0">
          <AdminFilterBar search={q} onSearchChange={setQ} searchPlaceholder="Search content or location">
            <Select value={tag} onValueChange={setTag}>
              <SelectTrigger aria-label="Filter by tag" className="w-full sm:w-48"><SelectValue placeholder="All tags" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_TAGS}>All tags</SelectItem>
                {(tags ?? []).map((t) => <SelectItem key={t.id} value={t.slug}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </AdminFilterBar>

          {postsQuery.isLoading ? (
            <AdminListSkeleton />
          ) : postsQuery.isError ? (
            <ErrorState error={postsQuery.error} onRetry={() => postsQuery.refetch()} retrying={postsQuery.isRefetching} />
          ) : posts.length === 0 ? (
            <EmptyState
              icon="message"
              title="No posts found"
              description={q || activeTag ? "No posts match these filters." : "Member posts will appear here for moderation."}
              action={q || activeTag ? { label: "Clear filters", onClick: () => { setQ(""); setTag(ALL_TAGS); } } : undefined}
            />
          ) : (
            <ul className="space-y-3">
              {posts.map((p, i) => {
                const images = (p.media ?? []).filter((m) => m.type === "IMAGE").map((m) => m.url);
                return (
                  <li key={p.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="press flex min-h-11 min-w-0 items-center gap-3 text-left"
                        onClick={() => { setProfileUserId(p.authorUserId); setProfileOpen(true); }}
                        aria-label={`Open profile of ${p.authorDisplayName || "member"}`}
                      >
                        <Avatar className="h-10 w-10 border border-border">
                          <AvatarImage src={p.authorPhotoUrl ?? undefined} alt="" />
                          <AvatarFallback>{initialsOf(p.authorDisplayName)}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{p.authorDisplayName || "Member"}</span>
                          <span className="block truncate text-xs text-muted-foreground">{when(p.createdAt)}</span>
                        </span>
                      </button>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="outline" size="icon" className="press h-11 w-11" aria-label="Edit post" onClick={() => { setEdit(p); setEditContent(p.content); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="press h-11 w-11 text-destructive" aria-label="Delete post" disabled={deletePostMutation.isPending} onClick={() => askDeletePost(p)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm">{p.content}</p>
                    {images.length > 0 && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {images.slice(0, 3).map((u, idx) => (
                          <button key={u} type="button" className="press overflow-hidden rounded-lg border border-border" onClick={() => setLightbox({ images, index: idx })} aria-label={`Open photo ${idx + 1} full screen`}>
                            <img src={u} alt="" className="h-20 w-full object-cover" loading="lazy" />
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5" aria-hidden /> {p.likeCount} likes</span>
                      <span className="inline-flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" aria-hidden /> {p.commentCount} comments</span>
                      <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" aria-hidden /> {p.viewCount} views</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="reports" className="mt-0">
          {reportsQuery.isLoading ? (
            <AdminListSkeleton rows={3} />
          ) : reportsQuery.isError ? (
            <ErrorState error={reportsQuery.error} onRetry={() => reportsQuery.refetch()} retrying={reportsQuery.isRefetching} />
          ) : openReports.length === 0 ? (
            <EmptyState icon="alert" title="No open reports" description="Reported posts waiting for review will show up here." />
          ) : (
            <ul className="space-y-3">
              {openReports.map((r) => (
                <li key={r.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">Report #{r.id} on post {r.postId}</p>
                    <StatusChip label="Open" tone="warning" />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{when(r.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                    {r.reason || "No reason given"}{r.details ? `: ${r.details}` : ""}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                    <Button variant="outline" className="press min-h-11" disabled={reviewReportMutation.isPending} onClick={() => reviewReportMutation.mutate({ id: r.id, status: "DISMISSED" })}>Dismiss</Button>
                    <Button className="press min-h-11" disabled={reviewReportMutation.isPending} onClick={() => reviewReportMutation.mutate({ id: r.id, status: "RESOLVED" })}>
                      {reviewReportMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Resolve
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="tags" className="mt-0 space-y-4">
          <form
            className="space-y-2 rounded-2xl border border-border bg-card p-4"
            onSubmit={(e) => { e.preventDefault(); if (newTag.trim()) createTagMutation.mutate(); }}
          >
            <Label htmlFor="new-tag">New tag</Label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input id="new-tag" value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="e.g. Announcements" className="flex-1" />
              <Button type="submit" className="press min-h-12 sm:min-h-10" disabled={!newTag.trim() || createTagMutation.isPending}>
                {createTagMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create tag
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">A tag can only be deleted when no post uses it.</p>
          </form>

          {tagsQuery.isLoading ? (
            <AdminListSkeleton rows={3} />
          ) : tagsQuery.isError ? (
            <ErrorState error={tagsQuery.error} onRetry={() => tagsQuery.refetch()} retrying={tagsQuery.isRefetching} />
          ) : (tags ?? []).length === 0 ? (
            <EmptyState icon="folder" title="No tags yet" description="Create a tag above so members can categorise their posts." />
          ) : (
            <ul className="space-y-2">
              {(tags ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 pl-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{t.slug} · {t.postCount} post{t.postCount === 1 ? "" : "s"}</p>
                  </div>
                  <Button variant="outline" size="icon" className="press h-11 w-11 shrink-0 text-destructive" aria-label={`Delete tag ${t.name}`} disabled={t.postCount > 0 || deleteTagMutation.isPending} title={t.postCount > 0 ? "In use by posts" : undefined} onClick={() => askDeleteTag(t.id, t.name)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <AdminFormSheet
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title="Edit post"
        description="Fix or remove content from a member's post."
        onSubmit={() => updatePostMutation.mutate()}
        saving={updatePostMutation.isPending}
        dirty={!!edit && editContent !== edit.content}
        submitDisabled={!editContent.trim()}
      >
        <div className="space-y-2">
          <Label htmlFor="post-content">Content</Label>
          <Textarea id="post-content" rows={6} value={editContent} onChange={(e) => setEditContent(e.target.value)} aria-invalid={!editContent.trim()} />
          {!editContent.trim() && <p role="alert" className="text-sm text-destructive">Content cannot be empty.</p>}
        </div>
      </AdminFormSheet>

      <UserQuickProfileDialog
        open={profileOpen}
        onOpenChange={(o) => { setProfileOpen(o); if (!o) setProfileUserId(null); }}
        userId={profileUserId}
      />
      <ImageLightbox open={lightbox != null} images={(lightbox?.images ?? []).map((url) => ({ url }))} startIndex={lightbox?.index ?? 0} onClose={() => setLightbox(null)} />
      {confirmDialog}
    </AdminLayout>
  );
}
