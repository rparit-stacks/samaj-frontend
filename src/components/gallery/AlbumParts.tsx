import { useState } from "react";
import { Download, ImageIcon, ImageOff, Images, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { GalleryAlbumDto } from "@/lib/api";
import { formatAlbumDate } from "./gallery-utils";

/** Image with a shimmer until it has loaded and a fallback tile when it fails. Fixed box, no layout shift. */
export function LazyImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");
  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-muted", className)}>
      {state === "loading" && <div className="skeleton-shimmer absolute inset-0" aria-hidden />}
      {state === "error" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-muted text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden />
          <span className="text-xs">Couldn't load</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState("loaded")}
          onError={() => setState("error")}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-300",
            state === "loaded" ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}

export function AlbumCard({ album, onOpen, index }: { album: GalleryAlbumDto; onOpen: () => void; index: number }) {
  const date = formatAlbumDate(album.createdAt);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open album ${album.name}`}
      className="press-sm rise-in group block w-full select-none overflow-hidden rounded-2xl border border-border bg-card text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        {album.coverPhotoUrl ? (
          <LazyImage src={album.coverPhotoUrl} alt={`Cover of ${album.name}`} />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-secondary/15 to-accent/10">
            <ImageIcon className="h-10 w-10 text-primary/60" aria-hidden />
          </div>
        )}
        {typeof album.photoCount === "number" && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            <Images className="h-3.5 w-3.5" aria-hidden />
            {album.photoCount}
          </span>
        )}
        {!album.approved && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground shadow">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            Pending
          </span>
        )}
      </div>
      <div className="space-y-0.5 p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-foreground">{album.name}</h3>
        <p className="text-xs text-muted-foreground">
          {date}
          {!album.approved && (date ? " · " : "") + "Visible only to you"}
        </p>
      </div>
    </button>
  );
}

export function PhotoTile({
  url,
  alt,
  onOpen,
  index,
}: {
  url: string;
  alt: string;
  onOpen: () => void;
  index: number;
}) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View photo ${index + 1}`}
        className="press absolute inset-0 block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <LazyImage src={url} alt={alt} />
      </button>
      {/* Plain https link, no download attribute: works in the Android WebView. */}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Download photo ${index + 1}`}
        className="absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center focus-visible:outline-none"
      >
        <span className="press flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
          <Download className="h-4 w-4" aria-hidden />
        </span>
      </a>
    </div>
  );
}

export function AlbumGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Loading albums">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PhotoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading photos">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="aspect-square rounded-xl" />
      ))}
    </div>
  );
}
