import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, RotateCcw, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cloudApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const MAX_PHOTO_MB = 15;

interface Pending {
  id: string;
  file: File;
  status: "uploading" | "error";
  message?: string;
}

interface Props {
  photoUrls: string[];
  primaryIndex: number;
  /** Receives the new list and the index of the main photo in that list. */
  onChange: (urls: string[], primaryIndex: number) => void;
  onBusyChange: (busy: boolean) => void;
}

const tileBtn =
  "press flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30";

let seq = 0;

export function MatrimonyPhotoManager({ photoUrls, primaryIndex, onChange, onBusyChange }: Props) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [urlDraft, setUrlDraft] = useState("");
  const [urlError, setUrlError] = useState("");

  // Uploads finish after the user may have changed the list, so read the latest values from refs.
  const urlsRef = useRef(photoUrls);
  const primaryRef = useRef(primaryIndex);
  urlsRef.current = photoUrls;
  primaryRef.current = primaryIndex;

  const uploading = pending.some((p) => p.status === "uploading");
  useEffect(() => {
    onBusyChange(uploading);
  }, [uploading, onBusyChange]);

  const runUpload = useCallback(
    async (item: Pending) => {
      setPending((prev) => prev.map((p) => (p.id === item.id ? { ...p, status: "uploading", message: undefined } : p)));
      try {
        const { url } = await cloudApi.uploadMatrimonyImage(item.file);
        const nextUrls = [...urlsRef.current, url];
        const nextPrimary = urlsRef.current.length === 0 ? 0 : primaryRef.current;
        // Update the refs now so two uploads finishing in the same tick do not overwrite each other.
        urlsRef.current = nextUrls;
        primaryRef.current = nextPrimary;
        onChange(nextUrls, nextPrimary);
        setPending((prev) => prev.filter((p) => p.id !== item.id));
      } catch (err) {
        setPending((prev) => prev.map((p) => (p.id === item.id ? { ...p, status: "error", message: friendlyErrorText(err) } : p)));
      }
    },
    [onChange]
  );

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const items: Pending[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        toast({ title: `${file.name} is not an image.`, description: "Choose a JPG or PNG photo.", variant: "destructive" });
      } else if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        toast({ title: `${file.name} is too large.`, description: `Each photo can be up to ${MAX_PHOTO_MB} MB.`, variant: "destructive" });
      } else {
        items.push({ id: `p${++seq}`, file, status: "uploading" });
      }
    }
    if (items.length === 0) return;
    setPending((prev) => [...prev, ...items]);
    items.forEach((it) => void runUpload(it));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photoUrls.length) return;
    const next = [...photoUrls];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    const mainUrl = photoUrls[Math.min(primaryIndex, photoUrls.length - 1)];
    onChange(next, Math.max(0, next.indexOf(mainUrl)));
  };

  const remove = (i: number) => {
    const next = photoUrls.filter((_, j) => j !== i);
    let p = primaryIndex;
    if (i === primaryIndex) p = 0;
    else if (i < primaryIndex) p = primaryIndex - 1;
    onChange(next, Math.max(0, Math.min(p, next.length - 1)));
  };

  const addUrl = () => {
    const u = urlDraft.trim();
    if (!u) return;
    if (!/^https:\/\/\S+$/i.test(u)) {
      setUrlError("Enter a full link starting with https://");
      return;
    }
    if (photoUrls.includes(u)) {
      setUrlError("This photo is already in your album.");
      return;
    }
    setUrlError("");
    setUrlDraft("");
    onChange([...photoUrls, u], photoUrls.length === 0 ? 0 : primaryIndex);
  };

  const main = Math.min(Math.max(0, primaryIndex), Math.max(0, photoUrls.length - 1));

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Your album</p>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums" aria-live="polite">
            {photoUrls.length} {photoUrls.length === 1 ? "photo" : "photos"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photoUrls.map((url, i) => (
            <div
              key={url}
              className={cn(
                "relative aspect-[3/4] overflow-hidden rounded-xl border-2 bg-muted",
                i === main ? "border-primary" : "border-border"
              )}
            >
              <img src={url} alt={`Photo ${i + 1}${i === main ? " (main photo)" : ""}`} className="h-full w-full object-cover" />
              {i === main && (
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                  <Star className="h-3 w-3" aria-hidden /> Main
                </span>
              )}
              <button type="button" aria-label={`Remove photo ${i + 1}`} className={`${tileBtn} absolute right-1 top-1`} onClick={() => remove(i)}>
                <Trash2 className="h-4 w-4" />
              </button>
              <div className="absolute inset-x-1 bottom-1 flex items-center justify-between">
                <div className="flex gap-1">
                  <button type="button" aria-label={`Move photo ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)} className={tileBtn}>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Move photo ${i + 1} later`} disabled={i === photoUrls.length - 1} onClick={() => move(i, i + 1)} className={tileBtn}>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {i !== main && (
                  <button
                    type="button"
                    aria-label={`Make photo ${i + 1} the main photo`}
                    onClick={() => onChange(photoUrls, i)}
                    className="press inline-flex h-11 items-center gap-1 rounded-full bg-black/60 px-3 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Star className="h-3.5 w-3.5" /> Main
                  </button>
                )}
              </div>
            </div>
          ))}

          {pending.map((p) =>
            p.status === "uploading" ? (
              <div key={p.id} role="status" className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-2 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
                <span className="max-w-full truncate text-xs text-muted-foreground">Uploading {p.file.name}</span>
              </div>
            ) : (
              <div key={p.id} role="alert" className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-2 text-center">
                <AlertCircle className="h-6 w-6 text-destructive" aria-hidden />
                <span className="line-clamp-2 text-xs text-destructive">{p.message || "Upload failed"}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void runUpload(p)} className="press inline-flex h-11 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <RotateCcw className="h-3.5 w-3.5" /> Retry
                  </button>
                  <button type="button" aria-label={`Dismiss ${p.file.name}`} onClick={() => setPending((prev) => prev.filter((x) => x.id !== p.id))} className="press flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          )}

          <button
            type="button"
            onClick={() => input.current?.click()}
            className="press flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-card text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ImagePlus className="h-7 w-7 text-primary" aria-hidden />
            <span className="text-sm font-medium">Add photos</span>
          </button>
        </div>
        <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
        <p className="text-sm text-muted-foreground">
          Add at least one clear, recent photo. The main photo is shown first. JPG or PNG, up to {MAX_PHOTO_MB} MB each.
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-border/70 bg-background p-3">
        <Label htmlFor="matrimony-photo-url" className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-primary" aria-hidden /> Add a photo from a link (optional)
        </Label>
        <div className="flex gap-2">
          <Input
            id="matrimony-photo-url"
            type="url"
            inputMode="url"
            placeholder="e.g. https://example.com/photo.jpg"
            value={urlDraft}
            onChange={(e) => {
              setUrlDraft(e.target.value);
              setUrlError("");
            }}
            aria-invalid={!!urlError}
            aria-describedby={urlError ? "matrimony-photo-url-err" : undefined}
          />
          <Button type="button" variant="outline" className="press h-12 shrink-0 md:h-10" disabled={!urlDraft.trim()} onClick={addUrl}>
            Add
          </Button>
        </div>
        {urlError && (
          <p id="matrimony-photo-url-err" role="alert" className="text-sm text-destructive">
            {urlError}
          </p>
        )}
      </div>
    </div>
  );
}
