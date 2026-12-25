import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Image as ImageIcon } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, StatusChip } from "@/components/admin/kit";
import { MatrimonyAdminNav, MatrimonyPager } from "@/components/admin/MatrimonyAdminNav";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { adminMatrimonyContentApi } from "@/lib/api";
import { cn } from "@/lib/utils";

function formatDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

type Tab = "photos" | "bios";

export default function AdminMatrimonyContent() {
  const [tab, setTab] = useState<Tab>("photos");
  const [photoPage, setPhotoPage] = useState(0);
  const [photoSearch, setPhotoSearch] = useState("");
  const [bioPage, setBioPage] = useState(0);
  const [bioSearch, setBioSearch] = useState("");
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());

  const photosQ = useQuery({
    queryKey: ["admin", "matrimony", "content", "photos", photoPage, photoSearch],
    queryFn: () => adminMatrimonyContentApi.listPhotos({ page: photoPage, size: 20, q: photoSearch || undefined }),
  });
  const biosQ = useQuery({
    queryKey: ["admin", "matrimony", "content", "bios", bioPage, bioSearch],
    queryFn: () => adminMatrimonyContentApi.listBios({ page: bioPage, size: 20, q: bioSearch || undefined }),
  });

  const photos = photosQ.data;
  const bios = biosQ.data;
  const photoList = photos?.content ?? [];
  const bioList = bios?.content ?? [];

  const TABS: { id: Tab; label: string; icon: typeof FileText; count?: number }[] = [
    { id: "photos", label: "Photos", icon: ImageIcon, count: photos?.totalElements },
    { id: "bios", label: "Biographies", icon: FileText, count: bios?.totalElements },
  ];

  return (
    <AdminLayout>
      <AdminPageHeader title="Matrimony" description="Review profile photos and biographies." />
      <MatrimonyAdminNav />

      <div role="tablist" aria-label="Content type" className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "press flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
            {t.count !== undefined && <span className="text-xs text-muted-foreground">({t.count})</span>}
          </button>
        ))}
      </div>

      {tab === "photos" ? (
        <section aria-label="Photos">
          <AdminFilterBar search={photoSearch} onSearchChange={(v) => { setPhotoSearch(v); setPhotoPage(0); }} searchPlaceholder="Search by profile name" />
          {photosQ.isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" aria-busy="true">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-2xl" />)}
            </div>
          ) : photosQ.isError ? (
            <ErrorState error={photosQ.error} onRetry={() => photosQ.refetch()} retrying={photosQ.isRefetching} />
          ) : photoList.length === 0 ? (
            <EmptyState
              icon="image"
              title={photoSearch ? "No photos match" : "No photos uploaded yet"}
              description={photoSearch ? "Try a different profile name." : "Profile photos will appear here for review."}
              action={photoSearch ? { label: "Clear search", onClick: () => { setPhotoSearch(""); setPhotoPage(0); } } : undefined}
            />
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {photoList.map((p, i) => {
                  const key = `${p.profileId}-${i}`;
                  const broken = brokenPhotos.has(p.photoUrl);
                  return (
                    <li key={key} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                      <button
                        type="button"
                        disabled={broken}
                        onClick={() => setLightbox(i)}
                        aria-label={`Open photo of ${p.profileName} full screen`}
                        className="press relative block aspect-square w-full bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {broken ? (
                          <span className="flex h-full items-center justify-center text-xs text-muted-foreground">Image unavailable</span>
                        ) : (
                          <img
                            src={p.photoUrl}
                            alt={`Photo of ${p.profileName}`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                            onError={() => setBrokenPhotos((s) => new Set(s).add(p.photoUrl))}
                          />
                        )}
                        {p.flagged && <span className="absolute left-2 top-2"><StatusChip label="Flagged" tone="danger" className="bg-card" /></span>}
                      </button>
                      <div className="p-3">
                        <p className="truncate text-sm font-semibold text-foreground">{p.profileName}</p>
                        <p className="truncate text-xs text-muted-foreground">{p.ownerEmail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <MatrimonyPager page={photoPage} totalPages={photos?.totalPages} onChange={setPhotoPage} />
            </>
          )}
        </section>
      ) : (
        <section aria-label="Biographies">
          <AdminFilterBar search={bioSearch} onSearchChange={(v) => { setBioSearch(v); setBioPage(0); }} searchPlaceholder="Search by profile name" />
          {biosQ.isLoading ? (
            <AdminListSkeleton rows={5} />
          ) : biosQ.isError ? (
            <ErrorState error={biosQ.error} onRetry={() => biosQ.refetch()} retrying={biosQ.isRefetching} />
          ) : bioList.length === 0 ? (
            <EmptyState
              icon="file"
              title={bioSearch ? "No biographies match" : "No biographies yet"}
              description={bioSearch ? "Try a different profile name." : "Biographies written by members will appear here for review."}
              action={bioSearch ? { label: "Clear search", onClick: () => { setBioSearch(""); setBioPage(0); } } : undefined}
            />
          ) : (
            <>
              <ul className="space-y-3">
                {bioList.map((b, i) => (
                  <li key={b.profileId} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-foreground">{b.profileName}</p>
                        <p className="truncate text-sm text-muted-foreground">{b.ownerEmail}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        {b.flagged && <StatusChip label="Flagged" tone="danger" />}
                        {formatDate(b.createdAt) && <span className="text-xs text-muted-foreground">{formatDate(b.createdAt)}</span>}
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">{b.bio}</p>
                  </li>
                ))}
              </ul>
              <MatrimonyPager page={bioPage} totalPages={bios?.totalPages} onChange={setBioPage} />
            </>
          )}
        </section>
      )}

      <ImageLightbox
        images={photoList.map((p) => ({ url: p.photoUrl, alt: `Photo of ${p.profileName}` }))}
        startIndex={lightbox ?? 0}
        open={lightbox !== null}
        onClose={() => setLightbox(null)}
      />
    </AdminLayout>
  );
}
