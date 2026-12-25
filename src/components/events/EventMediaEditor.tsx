import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2, Video as VideoIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cloudApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

export const MAX_PHOTOS = 5;
export const MAX_VIDEO_MB = 60;
const MAX_PHOTO_MB = 15;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

interface Props {
  photos: string[];
  setPhotos: React.Dispatch<React.SetStateAction<string[]>>;
  videoUrl: string;
  setVideoUrl: (v: string) => void;
  /** Reports whether any upload is running, so the form can block Save. */
  onBusyChange: (busy: boolean) => void;
}

const tileBtn =
  "press flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30";

export function EventMediaEditor({ photos, setPhotos, videoUrl, setVideoUrl, onBusyChange }: Props) {
  const { toast } = useToast();
  const [uploadingNames, setUploadingNames] = useState<string[]>([]);
  const [videoUploading, setVideoUploading] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const photosBusy = uploadingNames.length > 0;

  useEffect(() => {
    onBusyChange(photosBusy || videoUploading);
  }, [photosBusy, videoUploading, onBusyChange]);

  const onPickPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = MAX_PHOTOS - photos.length - uploadingNames.length;
    if (room <= 0) {
      toast({ title: `You can add at most ${MAX_PHOTOS} photos.`, variant: "destructive" });
      return;
    }
    if (files.length > room) {
      toast({ title: `Only ${room} more photo${room === 1 ? "" : "s"} allowed; extra files were skipped.` });
    }
    const valid: File[] = [];
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith("image/")) {
        toast({ title: `${file.name} is not an image.`, variant: "destructive" });
      } else if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        toast({ title: `${file.name} is too large (max ${MAX_PHOTO_MB} MB).`, variant: "destructive" });
      } else {
        valid.push(file);
      }
    }
    if (valid.length === 0) return;
    setUploadingNames(valid.map((f) => f.name));
    for (const file of valid) {
      try {
        const { url } = await cloudApi.uploadEventImage(file);
        setPhotos((prev) => [...prev, url].slice(0, MAX_PHOTOS));
      } catch (err) {
        toast({ title: `Could not upload ${file.name}`, description: friendlyErrorText(err), variant: "destructive" });
      } finally {
        setUploadingNames((prev) => prev.filter((n, i) => !(n === file.name && i === prev.indexOf(file.name))));
      }
    }
  };

  const movePhoto = (from: number, to: number) => {
    setPhotos((prev) => {
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
  };

  const onPickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) {
      toast({ title: "Unsupported video format", description: "Use MP4, WebM or MOV.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast({ title: `Video is too large (max ${MAX_VIDEO_MB} MB).`, variant: "destructive" });
      return;
    }
    setVideoUploading(true);
    try {
      const { url } = await cloudApi.uploadEventImage(file);
      setVideoUrl(url);
      toast({ title: "Video uploaded" });
    } catch (err) {
      toast({ title: "Video upload failed", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setVideoUploading(false);
    }
  };

  const slotsLeft = MAX_PHOTOS - photos.length - uploadingNames.length;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Photos</p>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums" aria-live="polite">
            {photos.length} / {MAX_PHOTOS}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((url, i) => (
            <div key={url + i} className="relative aspect-video overflow-hidden rounded-xl border border-border bg-muted">
              <img src={url} alt={`Event photo ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">Cover</span>
              )}
              <button type="button" aria-label={`Remove photo ${i + 1}`} className={`${tileBtn} absolute right-1 top-1`} onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </button>
              <div className="absolute inset-x-1 bottom-1 flex items-center justify-between">
                <div className="flex gap-1">
                  <button type="button" aria-label={`Move photo ${i + 1} earlier`} disabled={i === 0} onClick={() => movePhoto(i, i - 1)} className={tileBtn}>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Move photo ${i + 1} later`} disabled={i === photos.length - 1} onClick={() => movePhoto(i, i + 1)} className={tileBtn}>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {i !== 0 && (
                  <button type="button" aria-label={`Make photo ${i + 1} the cover`} onClick={() => movePhoto(i, 0)} className="press inline-flex h-11 items-center gap-1 rounded-full bg-black/60 px-3 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                    <Star className="h-3.5 w-3.5" /> Cover
                  </button>
                )}
              </div>
            </div>
          ))}
          {uploadingNames.map((name, i) => (
            <div key={`up-${name}-${i}`} role="status" className="flex aspect-video flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-2 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="max-w-full truncate text-xs text-muted-foreground">Uploading {name}</span>
            </div>
          ))}
          {slotsLeft > 0 && (
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              className="press flex aspect-video flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-card text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ImagePlus className="h-6 w-6 text-primary" />
              <span className="text-xs font-medium">Add photos</span>
            </button>
          )}
        </div>
        <input ref={photoInput} type="file" accept="image/*" multiple className="hidden" onChange={onPickPhotos} />
        <p className="text-sm text-muted-foreground">The first photo is the cover. JPG or PNG, up to {MAX_PHOTO_MB} MB each.</p>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Video (optional)</p>
        {videoUrl ? (
          <div className="space-y-3">
            <video src={videoUrl} controls preload="metadata" playsInline className="max-h-72 w-full rounded-xl bg-black" />
            <Button type="button" variant="outline" className="gap-2" onClick={() => setVideoUrl("")}>
              <X className="h-4 w-4" /> Remove video
            </Button>
          </div>
        ) : (
          <button
            type="button"
            disabled={videoUploading}
            onClick={() => videoInput.current?.click()}
            className="press flex min-h-[112px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card p-4 text-center text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {videoUploading ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <VideoIcon className="h-7 w-7 text-primary" />}
            <span className="text-sm font-medium">{videoUploading ? "Uploading video, please wait" : "Add a video"}</span>
          </button>
        )}
        <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={onPickVideo} />
        <p className="text-sm text-muted-foreground">One video. MP4, WebM or MOV, up to {MAX_VIDEO_MB} MB.</p>
      </div>
    </div>
  );
}
