import { useMemo, useState } from "react";
import { Calendar, Check, Edit2, Eye, Image as ImageIcon, Images, Loader2, ShieldAlert, ShieldCheck, Trash2, User, X } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/ui/stat-card";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminFilterBar, AdminFormSheet, AdminPageHeader, AdminStatsSkeleton, StatusChip } from "@/components/admin/kit";
import { adminGalleryApi, type AdminGalleryAlbumDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

type StatusTab = "all" | "pending" | "approved";

export default function AdminGallery() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [editingAlbum, setEditingAlbum] = useState<AdminGalleryAlbumDto | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [reviewAlbum, setReviewAlbum] = useState<AdminGalleryAlbumDto | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", approved: false });
  const [actingId, setActingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

  const { data: albums, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "gallery", "list"],
    queryFn: () => adminGalleryApi.list(),
  });

  const stats = useMemo(() => {
    const list = albums ?? [];
    return { total: list.length, pending: list.filter((a) => !a.approved).length, approved: list.filter((a) => a.approved).length };
  }, [albums]);

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = albums ?? [];
    if (statusTab === "pending") list = list.filter((a) => !a.approved);
    if (statusTab === "approved") list = list.filter((a) => a.approved);
    if (!q) return list;
    return list.filter((a) => a.name.toLowerCase().includes(q) || a.createdByName.toLowerCase().includes(q) || a.createdById.toLowerCase().includes(q));
  }, [albums, searchQuery, statusTab]);

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; name: string; approved: boolean }) =>
      adminGalleryApi.update(data.id, { name: data.name, approved: data.approved }),
    onMutate: ({ id }) => setActingId(id),
    onSettled: () => setActingId(null),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gallery"] });
      toast.success("Album updated");
      setEditOpen(false);
      setEditingAlbum(null);
      setReviewAlbum((cur) => (cur && cur.id === data.id ? data : cur));
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminGalleryApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gallery"] });
      toast.success("Album deleted");
      setReviewOpen(false);
      setReviewAlbum(null);
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const askDelete = async (album: AdminGalleryAlbumDto) => {
    const ok = await confirm({
      title: "Delete this album?",
      description: `"${album.name}" and every photo in it will be removed from the server. This cannot be undone.`,
      confirmLabel: "Delete album",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(album.id);
  };

  const openReview = (album: AdminGalleryAlbumDto) => { setReviewAlbum(album); setReviewOpen(true); };

  const handleEdit = (album: AdminGalleryAlbumDto) => {
    setEditingAlbum(album);
    setEditForm({ name: album.name, approved: album.approved });
    setReviewOpen(false);
    setEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingAlbum || !editForm.name.trim()) return;
    updateMutation.mutate({ id: editingAlbum.id, name: editForm.name.trim(), approved: editForm.approved });
  };

  const setApproved = (album: AdminGalleryAlbumDto, approved: boolean) =>
    updateMutation.mutate({ id: album.id, name: album.name, approved });

  const displayUrls = (a: AdminGalleryAlbumDto) => {
    if (a.photoUrls?.length) return a.photoUrls;
    return a.coverPhotoUrl ? [a.coverPhotoUrl] : [];
  };

  const approveButton = (album: AdminGalleryAlbumDto, className?: string) => {
    const busy = actingId === album.id && updateMutation.isPending;
    return album.approved ? (
      <Button variant="outline" className={cn("press min-h-11", className)} disabled={busy} onClick={() => setApproved(album, false)}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <X className="mr-2 h-4 w-4" aria-hidden />}Unapprove
      </Button>
    ) : (
      <Button className={cn("press min-h-11 bg-success text-success-foreground hover:bg-success/90", className)} disabled={busy} onClick={() => setApproved(album, true)}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-2 h-4 w-4" aria-hidden />}Approve
      </Button>
    );
  };

  return (
    <AdminLayout>
      <AdminPageHeader title="Gallery moderation" description="Review each album's photos, then approve or hide it from the community gallery." />

      {isLoading ? (
        <AdminStatsSkeleton count={3} />
      ) : albums ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard title="Total albums" value={stats.total} icon={Images} />
          <StatCard title="Pending review" value={stats.pending} icon={ShieldAlert} />
          <StatCard title="Approved" value={stats.approved} icon={ShieldCheck} />
        </div>
      ) : null}

      <div className="mt-4">
        <AdminFilterBar search={searchQuery} onSearchChange={setSearchQuery} searchPlaceholder="Search by album name or creator">
          <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as StatusTab)}>
            <TabsList className="grid h-11 w-full grid-cols-3 sm:w-72">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="approved">Approved</TabsTrigger>
            </TabsList>
          </Tabs>
        </AdminFilterBar>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="space-y-2 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-11 w-full rounded-xl" /></div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : filteredAlbums.length === 0 ? (
          (albums?.length ?? 0) === 0 ? (
            <EmptyState icon="image" title="No albums yet" description="Albums that members create will show up here for review." />
          ) : (
            <EmptyState icon="search" title="No albums match" description="Try another tab or clear the search." action={{ label: "Clear filters", onClick: () => { setSearchQuery(""); setStatusTab("all"); } }} />
          )
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredAlbums.map((album, i) => {
              const thumbs = displayUrls(album);
              return (
                <article key={album.id} style={{ "--i": Math.min(i, 8) } as React.CSSProperties} className={cn("rise-in overflow-hidden rounded-2xl border bg-card shadow-sm", album.approved ? "border-border" : "border-warning/60")}>
                  <button type="button" onClick={() => openReview(album)} aria-label={`Review ${album.name}`} className="press-sm relative block aspect-[4/3] w-full bg-muted">
                    {thumbs[0] ? (
                      <img src={thumbs[0]} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-muted-foreground"><ImageIcon className="h-12 w-12 opacity-40" aria-hidden /></span>
                    )}
                    <span className="absolute left-2 top-2 flex flex-wrap gap-1">
                      <StatusChip className="bg-background" label={album.approved ? "Approved" : "Pending"} tone={album.approved ? "success" : "warning"} />
                      <StatusChip className="bg-background" label={`${album.photoCount} photos`} />
                    </span>
                  </button>
                  <div className="space-y-3 p-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{album.name}</h3>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground"><User className="h-3 w-3 shrink-0" aria-hidden />{album.createdByName}</p>
                      {formatDate(album.createdAt) && <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Calendar className="h-3 w-3" aria-hidden />{formatDate(album.createdAt)}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" className="press min-h-11" onClick={() => openReview(album)}><Eye className="mr-2 h-4 w-4" aria-hidden />Review</Button>
                      {approveButton(album)}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ResponsiveSheet open={reviewOpen} onOpenChange={(o) => setReviewOpen(o)} title={reviewAlbum?.name ?? "Album"} description={reviewAlbum ? [reviewAlbum.createdByName, formatDate(reviewAlbum.createdAt)].filter(Boolean).join(" · ") : undefined}>
        {reviewAlbum && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <StatusChip label={reviewAlbum.approved ? "Approved: visible in app" : "Pending: hidden from gallery"} tone={reviewAlbum.approved ? "success" : "warning"} />
              <StatusChip label={`${reviewAlbum.photoCount} images`} />
            </div>
            {displayUrls(reviewAlbum).length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">This album has no photos yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {displayUrls(reviewAlbum).map((url, i) => (
                  <button key={`${url}-${i}`} type="button" onClick={() => setLightbox({ images: displayUrls(reviewAlbum), index: i })} aria-label={`Open photo ${i + 1} full screen`} className="press relative aspect-square overflow-hidden rounded-lg border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <img src={url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {approveButton(reviewAlbum, "col-span-2")}
              <Button variant="outline" className="press min-h-11" onClick={() => handleEdit(reviewAlbum)}><Edit2 className="mr-2 h-4 w-4" aria-hidden />Edit details</Button>
              <Button variant="outline" className="press min-h-11 text-destructive" disabled={deleteMutation.isPending} onClick={() => askDelete(reviewAlbum)}>
                {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="mr-2 h-4 w-4" aria-hidden />}Delete
              </Button>
            </div>
          </div>
        )}
      </ResponsiveSheet>

      <AdminFormSheet
        open={editOpen}
        onOpenChange={(o) => { setEditOpen(o); if (!o && editingAlbum) { setReviewAlbum(editingAlbum); setReviewOpen(true); } }}
        title="Edit album"
        onSubmit={handleSaveEdit}
        saving={updateMutation.isPending}
        dirty={!!editingAlbum && (editForm.name !== editingAlbum.name || editForm.approved !== editingAlbum.approved)}
        submitDisabled={!editForm.name.trim()}
      >
        <div className="space-y-2">
          <Label htmlFor="alb-name">Album name</Label>
          <Input id="alb-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="e.g. Annual gathering 2026" aria-invalid={!editForm.name.trim()} />
          {!editForm.name.trim() && <p role="alert" className="text-sm text-destructive">Album name is required.</p>}
        </div>
        {editingAlbum && (
          <dl className="space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Creator</dt><dd className="truncate font-medium">{editingAlbum.createdByName}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Photos</dt><dd className="font-medium">{editingAlbum.photoCount}</dd></div>
          </dl>
        )}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
          <div>
            <Label htmlFor="alb-appr">Approved</Label>
            <p className="text-sm text-muted-foreground">Visible in the community gallery.</p>
          </div>
          <Switch id="alb-appr" checked={editForm.approved} onCheckedChange={(c) => setEditForm({ ...editForm, approved: c })} />
        </div>
      </AdminFormSheet>

      <ImageLightbox
        images={(lightbox?.images ?? []).map((url, i) => ({ url, alt: `Photo ${i + 1}` }))}
        startIndex={lightbox?.index ?? 0}
        open={!!lightbox}
        onClose={() => setLightbox(null)}
      />
      {confirmDialog}
    </AdminLayout>
  );
}
