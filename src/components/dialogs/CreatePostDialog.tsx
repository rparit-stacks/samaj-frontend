import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Image as ImageIcon, MapPin, Navigation, Loader2, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { userApi, type UserProfile } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { LocationPermissionDialog } from "@/components/dialogs/LocationPermissionDialog";
import { detectDeviceLocation, getGeolocationPermissionState, reverseGeocode } from "@/lib/locationPermission";
import { UploadQueue, type UploadTask } from "@/lib/uploadQueue";
import { readDraft, writeDraft } from "@/lib/communityFeedCache";
import { UploadThumb } from "@/components/feeds/UploadThumb";
import { TagChipInput } from "@/components/feeds/TagChipInput";
import { initialsOf } from "@/components/feeds/utils";
import type { PostDraft } from "@/components/feeds/usePostPublisher";

export const MAX_POST_CHARS = 500;
export const MAX_POST_FILES = 10;

interface CreatePostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Hand the draft to the publisher. The composer closes right away; publishing continues in the feed. */
  onSubmit: (draft: PostDraft) => void;
}

export function CreatePostDialog({ open, onOpenChange, onSubmit }: CreatePostDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [location, setLocation] = useState("");
  const [locStatus, setLocStatus] = useState<"idle" | "detecting" | "done" | "denied">("idle");
  const [locationRationaleOpen, setLocationRationaleOpen] = useState(false);
  const [locationPreviouslyDenied, setLocationPreviouslyDenied] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [showTags, setShowTags] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const queueRef = useRef<UploadQueue | null>(null);
  const submittedRef = useRef(false);
  if (!queueRef.current) queueRef.current = new UploadQueue("community", 3);

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: !!user,
    staleTime: 5 * 60_000,
  });
  const name = profile?.fullName || (user?.metadata?.name as string) || user?.email?.split("@")[0] || "You";
  const avatarUrl = profile?.avatarUrl ?? undefined;
  const profileCity = profile?.city?.trim() || "";

  // Restore the saved draft text each time the composer opens.
  useEffect(() => {
    if (!open) return;
    submittedRef.current = false;
    setContent((cur) => cur || readDraft(user?.id));
  }, [open, user?.id]);

  // Draft autosave (text only), debounced.
  useEffect(() => {
    if (!open || submittedRef.current) return;
    const t = setTimeout(() => writeDraft(user?.id, content), 400);
    return () => clearTimeout(t);
  }, [content, open, user?.id]);

  // Auto-growing text area.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [content, open]);

  useEffect(() => {
    if (!open) {
      setLocationRationaleOpen(false);
      return;
    }
    if (profileCity && !location) setLocation(profileCity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, profileCity]);

  const applyDeviceLocation = async () => {
    setLocStatus("detecting");
    try {
      const { lat, lon } = await detectDeviceLocation();
      const label = await reverseGeocode(lat, lon);
      if (label) {
        setLocation(label);
      } else if (profileCity) {
        setLocation(profileCity);
      } else {
        setLocation(`${lat.toFixed(3)}, ${lon.toFixed(3)}`);
      }
      setLocStatus("done");
    } catch {
      setLocStatus("denied");
      if (profileCity) {
        setLocation(profileCity);
        toast({
          title: "Using profile city",
          description: "Location permission was denied. You can edit the place name anytime.",
        });
      } else {
        toast({
          title: "Location unavailable",
          description: "Allow location access in your device settings to add where you are.",
          variant: "destructive",
        });
      }
    }
  };

  /** Rationale first (if needed), then the OS prompt; never automatic on open. */
  const requestLocationFromUser = async () => {
    const state = await getGeolocationPermissionState();
    if (state === "granted") {
      await applyDeviceLocation();
      return;
    }
    setLocationPreviouslyDenied(state === "denied");
    setLocationRationaleOpen(true);
  };

  const addFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!selected.length) return;
    const room = MAX_POST_FILES - tasks.length;
    if (selected.length > room) {
      toast({
        title: `You can add up to ${MAX_POST_FILES} photos`,
        description: room > 0 ? `Only the first ${room} were added.` : "Remove one to add another.",
      });
    }
    const added = selected.slice(0, Math.max(0, room)).map((f) => queueRef.current!.add(f));
    setTasks((prev) => [...prev, ...added]);
  };

  const removeTask = (task: UploadTask) => {
    task.cancel();
    task.releasePreview();
    setTasks((prev) => prev.filter((t) => t !== task));
  };

  /** Drop everything that belongs to this composer session (photos are cancelled; text stays as a draft). */
  const discardMedia = useCallback(() => {
    setTasks((prev) => {
      prev.forEach((t) => {
        t.cancel();
        t.releasePreview();
      });
      return [];
    });
  }, []);

  const resetAll = () => {
    setContent("");
    setTags([]);
    setShowTags(false);
    setLocation("");
    setLocStatus("idle");
    setTasks([]);
  };

  const handleClose = () => {
    if (!submittedRef.current) {
      if (content.trim()) toast({ title: "Draft saved", description: "Your text will be here next time." });
      discardMedia();
    }
    onOpenChange(false);
  };

  // Upload tasks live outside React: re-render when any of them changes so Post reflects failures/progress.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const offs = tasks.map((t) => t.subscribe(tick));
    return () => offs.forEach((off) => off());
  }, [tasks]);
  const hasFailed = tasks.some((t) => t.status === "error" || t.status === "cancelled");
  const trimmed = content.trim();
  const overLimit = content.length > MAX_POST_CHARS;
  const valid = (trimmed.length > 0 || tasks.length > 0) && !overLimit;
  const canPost = valid && !hasFailed;

  const handlePost = () => {
    if (!canPost || submittedRef.current) return;
    submittedRef.current = true;
    onSubmit({ content: trimmed, location: location.trim() || undefined, tags, tasks });
    writeDraft(user?.id, "");
    resetAll();
    onOpenChange(false);
  };

  const remaining = MAX_POST_CHARS - content.length;
  const uploading = tasks.filter((t) => t.active).length;

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(o) => {
          if (!o) handleClose();
          else onOpenChange(true);
        }}
      >
        <SheetContent
          side="bottom"
          className={cn(
            "flex h-[min(92dvh,760px)] flex-col gap-0 rounded-t-3xl border-0 p-0",
            "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
            "[&>button]:hidden",
          )}
        >
          <div className="flex justify-center pb-1 pt-2.5" aria-hidden>
            <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
          </div>

          <SheetHeader className="space-y-0 border-b border-border/60 px-3 pb-3 pt-1">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" className="press min-h-[44px] rounded-full px-4 text-muted-foreground" onClick={handleClose}>
                Cancel
              </Button>
              <SheetTitle className="flex-1 text-center text-base font-semibold tracking-tight">New post</SheetTitle>
              <Button type="button" className="press min-h-[44px] rounded-full px-6 font-semibold" disabled={!canPost} onClick={handlePost}>
                Post
              </Button>
            </div>
            <SheetDescription className="sr-only">Write a post, add photos and topics, then share it with the community.</SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex items-center gap-3 px-4 pt-4">
              <Avatar className="h-11 w-11 shrink-0 ring-2 ring-border/50">
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">{initialsOf(name, "U")}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold leading-tight">{name}</p>
                <button
                  type="button"
                  onClick={() => void requestLocationFromUser()}
                  className="press relative mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-muted/70 px-3 py-1 text-xs font-medium text-muted-foreground after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
                >
                  {locStatus === "detecting" ? (
                    <>
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-primary" aria-hidden /> Detecting location…
                    </>
                  ) : location ? (
                    <>
                      <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                      <span className="truncate">{location}</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="h-3 w-3 shrink-0" aria-hidden /> Add location
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="px-4 pt-3">
              <label htmlFor="post-text" className="sr-only">
                Post text
              </label>
              <textarea
                id="post-text"
                ref={textRef}
                autoFocus
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What's happening in the community?"
                aria-invalid={overLimit}
                className="block min-h-[96px] w-full resize-none bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground/60"
              />
            </div>

            {tasks.length > 0 && (
              <div className="px-4 pb-2 pt-2">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide" role="list" aria-label="Photos">
                  {tasks.map((t, i) => (
                    <div key={t.id} role="listitem" className="shrink-0">
                      <UploadThumb task={t} index={i} className="h-28 w-28" onRemove={() => removeTask(t)} />
                    </div>
                  ))}
                  {tasks.length < MAX_POST_FILES && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Add more photos"
                      className="press flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ImageIcon className="h-5 w-5" aria-hidden />
                      <span className="text-xs font-medium">Add</span>
                    </button>
                  )}
                </div>
                {hasFailed ? (
                  <p className="mt-2 text-sm text-destructive" role="alert">
                    A photo did not upload. Tap Retry on it, or remove it, to post.
                  </p>
                ) : uploading > 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground" role="status">
                    Uploading {uploading} {uploading === 1 ? "photo" : "photos"} while you write…
                  </p>
                ) : null}
              </div>
            )}

            {showTags && (
              <div className="space-y-2 border-t border-border/50 px-4 py-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Tag className="h-4 w-4 text-primary" aria-hidden /> Topics
                </p>
                <TagChipInput value={tags} onChange={setTags} />
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-border/60 px-2 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center">
                <input ref={fileInputRef} type="file" multiple accept="image/*,video/*" className="hidden" onChange={addFiles} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="press h-11 w-11 rounded-full"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={tasks.length >= MAX_POST_FILES}
                  aria-label="Add photos or video"
                >
                  <ImageIcon className="h-5 w-5 text-success" />
                </Button>
                <EmojiPicker onSelect={(emoji) => setContent((prev) => prev + emoji)} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="press h-11 w-11 rounded-full"
                  onClick={() => void requestLocationFromUser()}
                  aria-label="Update location"
                >
                  <MapPin className={cn("h-5 w-5", location ? "text-primary" : "text-muted-foreground")} />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("press h-11 w-11 rounded-full", (showTags || tags.length > 0) && "bg-primary/10")}
                  onClick={() => setShowTags((v) => !v)}
                  aria-label="Add topics"
                  aria-pressed={showTags}
                >
                  <Tag className="h-5 w-5 text-primary" />
                  {tags.length > 0 && <span className="sr-only">{tags.length} selected</span>}
                </Button>
              </div>
              <span
                className={cn(
                  "pr-3 text-xs tabular-nums",
                  overLimit ? "font-semibold text-destructive" : remaining <= 50 ? "text-foreground" : "text-muted-foreground",
                )}
                role={overLimit ? "alert" : undefined}
                aria-live="polite"
              >
                {content.length}/{MAX_POST_CHARS}
              </span>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <LocationPermissionDialog
        open={locationRationaleOpen}
        onOpenChange={setLocationRationaleOpen}
        previouslyDenied={locationPreviouslyDenied}
        onAllow={() => {
          void applyDeviceLocation();
        }}
      />
    </>
  );
}
