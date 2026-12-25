import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cloudApi, galleryApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { formatBytes, validateImages } from "./gallery-utils";

type Status = "queued" | "uploading" | "done" | "failed";
interface Picked {
  id: number;
  file: File;
  preview: string;
  status: Status;
  url?: string;
  error?: string;
}

const STEP_LABELS = ["Name", "Photos", "Review"];

interface CreateAlbumDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateAlbumDialog({ open, onOpenChange }: CreateAlbumDialogProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [cover, setCover] = useState<Picked | null>(null);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [uploading, setUploading] = useState(false);
  const nextId = useRef(1);
  const previews = useRef<Set<string>>(new Set());

  const makePicked = (file: File): Picked => {
    const preview = URL.createObjectURL(file);
    previews.current.add(preview);
    return { id: nextId.current++, file, preview, status: "queued" };
  };
  const dropPreview = (p: Picked) => {
    URL.revokeObjectURL(p.preview);
    previews.current.delete(p.preview);
  };
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const reset = () => {
    previews.current.forEach((u) => URL.revokeObjectURL(u));
    previews.current.clear();
    setStep(1);
    setName("");
    setCover(null);
    setPhotos([]);
    setUploading(false);
  };

  const createMutation = useMutation({
    mutationFn: galleryApi.createAlbum,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gallery"] });
      toast({ title: "Album created", description: "It will appear for everyone after admin approval." });
      onOpenChange(false);
      reset();
    },
    onError: (err) => toast({ title: "Couldn't create album", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const busy = uploading || createMutation.isPending;

  const reject = (rejected: string[]) => {
    if (rejected.length) {
      toast({
        title: rejected.length === 1 ? "1 file skipped" : `${rejected.length} files skipped`,
        description: rejected.slice(0, 3).join("; "),
        variant: "destructive",
      });
    }
  };

  const onCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { ok, rejected } = validateImages(Array.from(e.target.files ?? []).slice(0, 1));
    e.target.value = "";
    reject(rejected);
    if (ok[0]) {
      if (cover) dropPreview(cover);
      setCover(makePicked(ok[0]));
    }
  };
  const onPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { ok, rejected } = validateImages(Array.from(e.target.files ?? []));
    e.target.value = "";
    reject(rejected);
    if (ok.length) setPhotos((prev) => [...prev, ...ok.map(makePicked)]);
  };
  const removePhoto = (p: Picked) => {
    dropPreview(p);
    setPhotos((prev) => prev.filter((x) => x.id !== p.id));
  };

  const patch = (id: number, change: Partial<Picked>) => {
    setCover((c) => (c && c.id === id ? { ...c, ...change } : c));
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...change } : p)));
  };

  /** Step 2: upload every file that is not uploaded yet; failed ones can be retried. */
  const runUpload = async () => {
    if (!cover || photos.length === 0) {
      toast({ title: "Add a cover photo and at least one photo", variant: "destructive" });
      return;
    }
    setUploading(true);
    let failed = 0;
    for (const item of [cover, ...photos]) {
      if (item.status === "done") continue;
      patch(item.id, { status: "uploading", error: undefined });
      try {
        const res = await cloudApi.uploadGalleryImage(item.file);
        patch(item.id, { status: "done", url: res.url });
      } catch (err) {
        failed++;
        patch(item.id, { status: "failed", error: friendlyErrorText(err) });
      }
    }
    setUploading(false);
    if (failed > 0) {
      toast({
        title: `${failed} ${failed === 1 ? "photo" : "photos"} failed to upload`,
        description: "Tap Retry upload to try the failed ones again.",
        variant: "destructive",
      });
    } else {
      setStep(3);
    }
  };

  // Step 3 data, derived from the uploaded items.
  const donePhotos = photos.filter((p) => p.status === "done" && p.url);
  const total = (cover?.url ? 1 : 0) + donePhotos.length;
  const canRemove = total > 2;

  const removeReviewItem = (item: Picked, isCover: boolean) => {
    if (!canRemove) return;
    const url = item.url;
    if (isCover) {
      const first = donePhotos[0];
      dropPreview(item);
      setCover(first ?? null);
      setPhotos((prev) => prev.filter((p) => p.id !== first?.id));
    } else {
      removePhoto(item);
    }
    if (url) {
      cloudApi.deleteByUrl(url).catch((err) => {
        console.warn("Cloud delete failed", err);
        toast({ title: "Removed from the album", description: "The file could not be deleted from storage.", variant: "destructive" });
      });
    }
  };

  const submit = () => {
    if (!cover?.url || donePhotos.length === 0) {
      toast({ title: "An album needs a cover and at least one photo", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      name: name.trim(),
      coverPhotoUrl: cover.url,
      photoUrls: donePhotos.map((p) => p.url as string),
    });
  };

  const doneCount = [cover, ...photos].filter((p) => p?.status === "done").length;
  const allCount = (cover ? 1 : 0) + photos.length;
  const hasFailed = [cover, ...photos].some((p) => p?.status === "failed");

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create album</DialogTitle>
          <DialogDescription>
            Step {step} of 3: {STEP_LABELS[step - 1]}
          </DialogDescription>
          <div className="flex gap-1.5 pt-1" aria-hidden>
            {[1, 2, 3].map((n) => (
              <div key={n} className={cn("h-1.5 flex-1 rounded-full transition-colors", n <= step ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        </DialogHeader>

        {step === 1 && (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) setStep(2);
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="album-name">Album name</Label>
              <Input id="album-name" placeholder="e.g. Diwali 2025" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="press" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" className="press" disabled={!name.trim()}>
                Next
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="album-cover">Cover photo</Label>
              <label
                htmlFor="album-cover"
                className={cn(
                  "press relative flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-input bg-card text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring",
                  busy && "pointer-events-none opacity-70",
                )}
              >
                <input id="album-cover" type="file" accept="image/*" className="sr-only" onChange={onCover} disabled={busy} />
                {cover ? (
                  <>
                    <img src={cover.preview} alt="Selected cover" className="h-full w-full object-cover" />
                    <StatusBadge item={cover} />
                  </>
                ) : (
                  <span className="flex flex-col items-center gap-1">
                    <ImagePlus className="h-6 w-6 text-primary" aria-hidden />
                    Tap to choose a cover
                  </span>
                )}
              </label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="album-photos">Photos</Label>
              <label
                htmlFor="album-photos"
                className={cn(
                  "press flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-card text-sm font-medium text-primary focus-within:ring-2 focus-within:ring-ring",
                  busy && "pointer-events-none opacity-70",
                )}
              >
                <input id="album-photos" type="file" accept="image/*" multiple className="sr-only" onChange={onPhotos} disabled={busy} />
                <ImagePlus className="h-5 w-5" aria-hidden />
                Add photos (several at once)
              </label>
              <p className="text-xs text-muted-foreground">Images only, up to 15 MB each.</p>
              {photos.length > 0 && (
                <ul className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-4">
                  {photos.map((p) => (
                    <li key={p.id} className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                      <img src={p.preview} alt={p.file.name} className="h-full w-full object-cover" />
                      <StatusBadge item={p} />
                      {!busy && p.status !== "done" && (
                        <button
                          type="button"
                          aria-label={`Remove ${p.file.name}`}
                          onClick={() => removePhoto(p)}
                          className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1"
                        >
                          <span className="press flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white">
                            <X className="h-4 w-4" />
                          </span>
                        </button>
                      )}
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-0.5 text-[11px] text-white">
                        {formatBytes(p.file.size)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {uploading && (
              <div role="status" className="space-y-2 rounded-xl bg-muted p-3">
                <p className="flex items-center gap-2 text-sm">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                  Uploading {doneCount} of {allCount}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-background">
                  <div
                    className="h-full w-full origin-left bg-primary transition-transform duration-300"
                    style={{ transform: `scaleX(${allCount ? doneCount / allCount : 0})` }}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" className="press" onClick={() => setStep(1)} disabled={busy}>
                Back
              </Button>
              <Button className="press" onClick={runUpload} disabled={busy || !cover || photos.length === 0}>
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading
                  </>
                ) : hasFailed ? (
                  <>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Retry upload
                  </>
                ) : (
                  "Upload and continue"
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Check your photos and remove any you don't want. The first photo is the cover.
              {!canRemove && " An album needs a cover and at least one photo."}
            </p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {cover?.url && <ReviewTile item={cover} isCover canRemove={canRemove} disabled={busy} onRemove={() => removeReviewItem(cover, true)} />}
              {donePhotos.map((p) => (
                <ReviewTile key={p.id} item={p} canRemove={canRemove} disabled={busy} onRemove={() => removeReviewItem(p, false)} />
              ))}
            </ul>
            <DialogFooter>
              <Button variant="outline" className="press" onClick={() => setStep(2)} disabled={busy}>
                Back
              </Button>
              <Button className="press" onClick={submit} disabled={busy || total < 2}>
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating
                  </>
                ) : (
                  "Create album"
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatusBadge({ item }: { item: Picked }) {
  if (item.status === "queued") return null;
  return (
    <span
      className={cn(
        "absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white shadow",
        item.status === "done" && "bg-success",
        item.status === "failed" && "bg-destructive",
        item.status === "uploading" && "bg-black/65",
      )}
      title={item.error}
      role="img"
      aria-label={item.status === "failed" ? `Upload failed: ${item.error ?? ""}` : item.status}
    >
      {item.status === "done" && <Check className="h-3.5 w-3.5" />}
      {item.status === "failed" && <AlertCircle className="h-3.5 w-3.5" />}
      {item.status === "uploading" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
    </span>
  );
}

function ReviewTile({
  item,
  isCover,
  canRemove,
  disabled,
  onRemove,
}: {
  item: Picked;
  isCover?: boolean;
  canRemove: boolean;
  disabled: boolean;
  onRemove: () => void;
}) {
  return (
    <li className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
      <img src={item.preview} alt={item.file.name} className="h-full w-full object-cover" />
      {isCover && (
        <span className="absolute inset-x-0 bottom-0 bg-black/65 py-0.5 text-center text-[11px] font-medium text-white">Cover</span>
      )}
      {canRemove && (
        <button
          type="button"
          aria-label={`Remove ${item.file.name}`}
          disabled={disabled}
          onClick={onRemove}
          className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1 disabled:opacity-50"
        >
          <span className="press flex h-7 w-7 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow">
            <X className="h-4 w-4" />
          </span>
        </button>
      )}
    </li>
  );
}
