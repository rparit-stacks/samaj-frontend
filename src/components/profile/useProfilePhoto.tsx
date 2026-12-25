import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cloudApi, userApi } from "@/lib/api";
import type { UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

export type PhotoKind = "avatar" | "cover";
const MAX_BYTES = 10 * 1024 * 1024;

const COPY = {
  avatar: { noun: "profile photo", title: "Profile photo", choose: "Choose photo", take: "Take photo", remove: "Remove photo" },
  cover: { noun: "cover photo", title: "Cover photo", choose: "Choose photo", take: "Take photo", remove: "Remove photo" },
} as const;

interface Options {
  kind: PhotoKind;
  /** Whether a real photo currently exists (controls the Remove option). */
  hasPhoto: boolean;
  /** Called after the server accepted the change. `nextUrl` is null when the photo was removed. */
  onSaved: (nextUrl: string | null, updated: UserProfile) => void;
}

export type ProfilePhotoController = ReturnType<typeof useProfilePhoto>;

/**
 * Photo change flow for the avatar or cover: bottom sheet, instant local preview, upload progress and
 * a clear success/error message. Uses the existing upload + profile update endpoints.
 */
export function useProfilePhoto({ kind, hasPhoto, onSaved }: Options) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState<null | "uploading" | "removing">(null);
  const [preview, setPreview] = useState<string | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const copy = COPY[kind];
  const canUseCamera = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

  const persist = (url: string) =>
    userApi.updateProfile(kind === "avatar" ? { avatarUrl: url } : { coverImageUrl: url });

  const clearPreview = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPreview(null);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Not an image", description: "Please choose a JPG, PNG or WebP photo.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast({ title: "Photo is too large", description: "Please choose a photo smaller than 10 MB.", variant: "destructive" });
      return;
    }
    clearPreview();
    const local = URL.createObjectURL(file);
    previewRef.current = local;
    setPreview(local);
    setBusy("uploading");
    try {
      const res = kind === "avatar" ? await cloudApi.uploadProfileImage(file) : await cloudApi.uploadBackgroundImage(file);
      const updated = await persist(res.url);
      onSaved(res.url, updated);
      toast({ title: `${copy.title} updated`, description: "Your new photo is saved." });
    } catch (err) {
      toast({ title: `Could not update ${copy.noun}`, description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      clearPreview();
      setBusy(null);
    }
  };

  const handleRemove = async () => {
    setOpen(false);
    setConfirmRemove(false);
    setBusy("removing");
    try {
      // An empty string clears the photo; null would leave it unchanged on the server.
      const updated = await persist("");
      onSaved(null, updated);
      toast({ title: `${copy.title} removed` });
    } catch (err) {
      toast({ title: `Could not remove ${copy.noun}`, description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return {
    kind,
    copy,
    hasPhoto,
    canUseCamera,
    open,
    setOpen: (v: boolean) => {
      setOpen(v);
      if (!v) setConfirmRemove(false);
    },
    openSheet: () => {
      if (!busy) setOpen(true);
    },
    confirmRemove,
    setConfirmRemove,
    busy,
    preview,
    galleryRef,
    cameraRef,
    handleFile,
    handleRemove,
    pick: (ref: "gallery" | "camera") => {
      (ref === "gallery" ? galleryRef : cameraRef).current?.click();
      setOpen(false);
    },
  };
}

/** Bottom sheet (dialog) + hidden file inputs. The inputs live outside the dialog so they survive it closing. */
export function ProfilePhotoSheet({ c }: { c: ProfilePhotoController }) {
  const rowClass =
    "press flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-left text-base font-medium transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <>
      <input ref={c.galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => void c.handleFile(e)} />
      <input
        ref={c.cameraRef}
        type="file"
        accept="image/*"
        capture={c.kind === "avatar" ? "user" : "environment"}
        className="hidden"
        onChange={(e) => void c.handleFile(e)}
      />
      <Dialog open={c.open} onOpenChange={c.setOpen}>
        <DialogContent className="sm:max-w-sm">
          {c.confirmRemove ? (
            <>
              <DialogHeader>
                <DialogTitle>Remove {c.copy.noun}?</DialogTitle>
                <DialogDescription>
                  {c.kind === "avatar"
                    ? "Your initials will be shown instead. You can add a new photo any time."
                    : "A plain theme background will be shown instead. You can add a new cover any time."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => c.setConfirmRemove(false)} className="h-12">
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button variant="destructive" onClick={() => void c.handleRemove()} className="h-12">
                  <Trash2 className="h-4 w-4" />
                  Remove
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{c.copy.title}</DialogTitle>
                <DialogDescription>
                  {c.kind === "avatar" ? "Pick a clear, front-facing photo." : "Pick a wide photo for the top of your profile."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <button type="button" className={rowClass} onClick={() => c.pick("gallery")}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ImagePlus className="h-5 w-5" />
                  </span>
                  {c.copy.choose}
                </button>
                {c.canUseCamera && (
                  <button type="button" className={rowClass} onClick={() => c.pick("camera")}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Camera className="h-5 w-5" />
                    </span>
                    {c.copy.take}
                  </button>
                )}
                {c.hasPhoto && (
                  <button type="button" className={rowClass} onClick={() => c.setConfirmRemove(true)}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                      <Trash2 className="h-5 w-5" />
                    </span>
                    <span className="text-destructive">{c.copy.remove}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Dim overlay with a spinner and a label, shown over the photo while it uploads or is removed. */
export function PhotoBusyOverlay({ busy, round }: { busy: null | "uploading" | "removing"; round?: boolean }) {
  if (!busy) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-black/50 text-white ${round ? "rounded-full" : ""}`}
    >
      <Loader2 className="h-6 w-6 animate-spin" />
      <span className="text-[11px] font-medium">{busy === "uploading" ? "Uploading…" : "Removing…"}</span>
    </div>
  );
}
