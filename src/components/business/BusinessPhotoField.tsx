import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cloudApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

export const MAX_BUSINESS_PHOTOS = 10;
const MAX_PHOTO_MB = 15;

interface Props {
  photos: string[];
  setPhotos: React.Dispatch<React.SetStateAction<string[]>>;
  /** Reports whether any upload is running so the form can block Save. */
  onBusyChange: (busy: boolean) => void;
}

const tileBtn =
  "press flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

/** Photo upload tiles (first photo is the cover/logo tile shown in the directory). */
export function BusinessPhotoField({ photos, setPhotos, onBusyChange }: Props) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string[]>([]);
  const busy = uploading.length > 0;

  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = MAX_BUSINESS_PHOTOS - photos.length - uploading.length;
    if (room <= 0) {
      toast({ title: `You can add at most ${MAX_BUSINESS_PHOTOS} photos.`, variant: "destructive" });
      return;
    }
    if (files.length > room) toast({ title: `Only ${room} more photo${room === 1 ? "" : "s"} allowed; extra files were skipped.` });
    const valid: File[] = [];
    for (const f of files.slice(0, room)) {
      if (!f.type.startsWith("image/")) toast({ title: `${f.name} is not an image.`, variant: "destructive" });
      else if (f.size > MAX_PHOTO_MB * 1024 * 1024) toast({ title: `${f.name} is too large (max ${MAX_PHOTO_MB} MB).`, variant: "destructive" });
      else valid.push(f);
    }
    if (valid.length === 0) return;
    setUploading(valid.map((f) => f.name));
    for (const f of valid) {
      try {
        const { url } = await cloudApi.uploadToFolder("business", f);
        setPhotos((prev) => [...prev, url].slice(0, MAX_BUSINESS_PHOTOS));
      } catch (err) {
        toast({ title: `Could not upload ${f.name}`, description: friendlyErrorText(err), variant: "destructive" });
      } finally {
        setUploading((prev) => { const i = prev.indexOf(f.name); return i < 0 ? prev : prev.filter((_, k) => k !== i); });
      }
    }
  };

  const makeCover = (i: number) =>
    setPhotos((prev) => { const next = [...prev]; const [it] = next.splice(i, 1); next.unshift(it); return next; });

  const slots = MAX_BUSINESS_PHOTOS - photos.length - uploading.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Photos</p>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums" aria-live="polite">
          {photos.length} / {MAX_BUSINESS_PHOTOS}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((url, i) => (
          <div key={url + i} className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
            <img src={url} alt={`Business photo ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && (
              <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">Cover</span>
            )}
            <button type="button" aria-label={`Remove photo ${i + 1}`} className={`${tileBtn} absolute right-1 top-1`} onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
            {i !== 0 && (
              <button type="button" aria-label={`Make photo ${i + 1} the cover`} onClick={() => makeCover(i)} className="press absolute bottom-1 left-1 inline-flex h-11 items-center gap-1 rounded-full bg-black/60 px-3 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <Star className="h-3.5 w-3.5" /> Cover
              </button>
            )}
          </div>
        ))}
        {uploading.map((name, i) => (
          <div key={`up-${name}-${i}`} role="status" className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-2 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="max-w-full truncate text-xs text-muted-foreground">Uploading {name}</span>
          </div>
        ))}
        {slots > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="press flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card text-sm font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
          >
            <ImagePlus className="h-6 w-6 text-primary" />
            Add photos
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
      <p className="text-sm text-muted-foreground">
        Up to {MAX_BUSINESS_PHOTOS} images, {MAX_PHOTO_MB} MB each. The first photo is your cover in the directory.
      </p>
    </div>
  );
}
