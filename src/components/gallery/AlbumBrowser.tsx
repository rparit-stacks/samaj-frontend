import { useMemo, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ArrowLeft, Clock, Images, Search, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptySearch, EmptyState } from "@/components/ui/empty-state";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { galleryApi, type GalleryAlbumDto } from "@/lib/api";
import { AlbumCard, AlbumGridSkeleton, PhotoGridSkeleton, PhotoTile } from "./AlbumParts";
import { formatAlbumDate } from "./gallery-utils";

interface AlbumBrowserProps {
  albumsQuery: UseQueryResult<GalleryAlbumDto[]>;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  onCreate: () => void;
}

/** Album grid + album detail (photo grid, lightbox, share) shared by Gallery and My albums. */
export function AlbumBrowser({ albumsQuery, searchPlaceholder, emptyTitle, emptyDescription, onCreate }: AlbumBrowserProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  const albums = albumsQuery.data ?? [];
  const detailQuery = useQuery({
    queryKey: ["gallery", "album", selectedId],
    queryFn: () => galleryApi.getAlbum(selectedId!),
    enabled: !!selectedId,
  });
  const detail = detailQuery.data;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? albums.filter((a) => a.name.toLowerCase().includes(q)) : albums;
  }, [albums, search]);

  const lightboxImages = useMemo(
    () => (detail?.photoUrls ?? []).map((url, i) => ({ url, alt: `${detail?.name ?? "Album"} - photo ${i + 1}` })),
    [detail],
  );

  // ---- Album detail ----
  if (selectedId) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            className="press -ml-2 min-h-11 gap-2"
            onClick={() => {
              setSelectedId(null);
              setLightboxOpen(false);
            }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Albums
          </Button>
          {detail && (
            <Button variant="outline" className="press min-h-11 gap-2" onClick={() => setShareOpen(true)}>
              <Share2 className="h-4 w-4" aria-hidden />
              Share
            </Button>
          )}
        </div>

        {detailQuery.isLoading ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="skeleton-shimmer h-6 w-1/2 rounded-md" />
              <div className="skeleton-shimmer h-4 w-1/3 rounded-md" />
            </div>
            <PhotoGridSkeleton />
          </div>
        ) : detailQuery.isError || !detail ? (
          <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} retrying={detailQuery.isRefetching} />
        ) : (
          <>
            {!detail.approved && (
              <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-foreground">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
                <p>
                  <strong>Pending approval.</strong> Only you can see this album until an admin approves it.
                </p>
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-foreground">{detail.name}</h2>
              <p className="text-sm text-muted-foreground">
                {[formatAlbumDate(detail.createdAt), `${detail.photoUrls.length} ${detail.photoUrls.length === 1 ? "photo" : "photos"}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            {detail.photoUrls.length === 0 ? (
              <EmptyState icon="folder" title="No photos in this album" description="Photos added to this album will show up here." />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 lg:grid-cols-4">
                {detail.photoUrls.map((url, i) => (
                  <PhotoTile
                    key={`${url}-${i}`}
                    url={url}
                    index={i}
                    alt={`${detail.name} - photo ${i + 1}`}
                    onOpen={() => {
                      setPhotoIndex(i);
                      setLightboxOpen(true);
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <ImageLightbox images={lightboxImages} startIndex={photoIndex} open={lightboxOpen} onClose={() => setLightboxOpen(false)} />
        <ShareDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          title={detail?.name ?? "Album"}
          url={typeof window !== "undefined" ? window.location.href : undefined}
        />
      </div>
    );
  }

  // ---- Album list ----
  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          aria-label="Search albums"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-11 pr-11"
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch("")}
            className="press absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {albumsQuery.isLoading ? (
        <AlbumGridSkeleton />
      ) : albumsQuery.isError ? (
        <ErrorState error={albumsQuery.error} onRetry={() => albumsQuery.refetch()} retrying={albumsQuery.isRefetching} />
      ) : albums.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card shadow-card">
          <EmptyState
            icon={<Images className="h-8 w-8 text-primary" />}
            title={emptyTitle}
            description={emptyDescription}
            action={{ label: "Create album", onClick: onCreate }}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card shadow-card">
          <EmptySearch onClear={() => setSearch("")} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {filtered.map((album, i) => (
            <AlbumCard key={album.id} album={album} index={i} onOpen={() => setSelectedId(album.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
