import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CommunityPostMedia } from "@/lib/api";

function ImageCell({
  src,
  className,
  onOpen,
  label,
  overlay,
}: {
  src: string;
  className?: string;
  onOpen: () => void;
  label: string;
  overlay?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={cn(
        "press-sm relative block overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !loaded && !failed && "skeleton-shimmer",
        className,
      )}
    >
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden />
        </span>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn("h-full w-full object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
      {overlay && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-semibold text-white">
          {overlay}
        </span>
      )}
    </button>
  );
}

/** One image at its natural ratio, clamped between 4:5 portrait and 16:10 landscape so it is never a thin strip. */
function SingleImage({ src, label, onOpen }: { src: string; label: string; onOpen: () => void }) {
  const [ratio, setRatio] = useState(4 / 3);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      style={{ aspectRatio: String(ratio) }}
      className={cn(
        "press-sm relative block w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !loaded && !failed && "skeleton-shimmer",
      )}
    >
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden />
        </span>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w > 0 && h > 0) setRatio(Math.min(1.6, Math.max(0.8, w / h)));
            setLoaded(true);
          }}
          onError={() => setFailed(true)}
          className={cn("h-full w-full object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
    </button>
  );
}

/** Image grid for 1, 2, 3 and 4+ images, plus inline players for videos. */
export function PostMedia({
  media,
  onOpenImage,
}: {
  media: CommunityPostMedia[];
  onOpenImage: (imageIndex: number) => void;
}) {
  const images = media.filter((m) => m.type === "IMAGE");
  const videos = media.filter((m) => m.type === "VIDEO");
  const n = images.length;
  const extra = n > 4 ? n - 4 : 0;
  const label = (i: number) => `Open photo ${i + 1} of ${n}`;

  return (
    <div className="mt-3 space-y-0.5">
      {n === 1 && <SingleImage src={images[0].url} label={label(0)} onOpen={() => onOpenImage(0)} />}
      {n === 2 && (
        <div className="grid grid-cols-2 gap-0.5">
          {images.map((m, i) => (
            <ImageCell key={m.id} src={m.url} label={label(i)} onOpen={() => onOpenImage(i)} className="aspect-square" />
          ))}
        </div>
      )}
      {n === 3 && (
        <div className="grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-0.5">
          <ImageCell
            src={images[0].url}
            label={label(0)}
            onOpen={() => onOpenImage(0)}
            className="row-span-2 h-full"
          />
          <ImageCell src={images[1].url} label={label(1)} onOpen={() => onOpenImage(1)} className="h-full" />
          <ImageCell src={images[2].url} label={label(2)} onOpen={() => onOpenImage(2)} className="h-full" />
        </div>
      )}
      {n >= 4 && (
        <div className="grid grid-cols-2 gap-0.5">
          {images.slice(0, 4).map((m, i) => (
            <ImageCell
              key={m.id}
              src={m.url}
              label={label(i)}
              onOpen={() => onOpenImage(i)}
              className="aspect-square"
              overlay={i === 3 && extra > 0 ? `+${extra}` : undefined}
            />
          ))}
        </div>
      )}
      {videos.map((v) => (
        <video
          key={v.id}
          src={v.url}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full bg-black object-contain"
        />
      ))}
    </div>
  );
}
