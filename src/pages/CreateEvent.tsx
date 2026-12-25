import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { Calendar, MapPin, Clock, Image as ImageIcon, Plus, Video as VideoIcon, X, ArrowLeft, ArrowRight, Star, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { eventsApi, userApi, cloudApi } from "@/lib/api";

const eventTypes = [
  { id: "wedding", label: "Wedding" },
  { id: "cultural", label: "Cultural Program" },
  { id: "religious", label: "Religious Event" },
  { id: "meeting", label: "Meeting" },
  { id: "social", label: "Social Gathering" },
  { id: "sports", label: "Sports" },
  { id: "other", label: "Other" },
];

const MAX_PHOTOS = 5;
const MAX_VIDEO_MB = 60;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const RequiredStar = () => <span className="text-destructive">*</span>;

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function isValidTime(s: string): boolean {
  if (!s || !s.trim()) return true;
  return /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s.trim());
}

export default function CreateEventPage() {
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const { id: editId } = useParams<{ id: string }>();
  const isEdit = !!editId;
  const queryClient = useQueryClient();
  const [loadingEvent, setLoadingEvent] = useState(isEdit);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photosUploading, setPhotosUploading] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoUploading, setVideoUploading] = useState(false);
  const [scheduleItems, setScheduleItems] = useState<{ time: string; activity: string }[]>([]);
  const [organizerDisplayName, setOrganizerDisplayName] = useState("");
  const [organizerPhotoUrl, setOrganizerPhotoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    eventsApi
      .getById(Number(editId))
      .then((ev) => {
        if (cancelled) return;
        setTitle(ev.title);
        setEventType(ev.type);
        setDate(ev.date);
        setTime(ev.time ?? "");
        setLocation(ev.location);
        setDescription(ev.description ?? "");
        setPhotos(ev.photos && ev.photos.length > 0 ? ev.photos : ev.imageUrl ? [ev.imageUrl] : []);
        setVideoUrl(ev.videoUrl ?? "");
        setScheduleItems((ev.schedule ?? []).map((x) => ({ time: x.time ?? "", activity: x.activity ?? "" })));
        if (ev.canEdit === false && !ev.isOrganizer) {
          toast({ title: "You cannot edit this event.", variant: "destructive" });
          navigate(`/events/${ev.id}`, { replace: true });
        }
      })
      .catch((err: unknown) => {
        toast({ title: "Could not load event", description: err instanceof Error ? err.message : undefined, variant: "destructive" });
        navigate("/events", { replace: true });
      })
      .finally(() => !cancelled && setLoadingEvent(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  useEffect(() => {
    if (isEdit) return;
    userApi.getProfile().then((p) => {
      if (p?.fullName) setOrganizerDisplayName(p.fullName);
      if (p?.avatarUrl) setOrganizerPhotoUrl(p.avatarUrl);
    }).catch(() => {});
  }, []);

  function getValidationErrors(considerAllTouched = false): Record<string, string> {
    const e: Record<string, string> = {};
    if (considerAllTouched || touched.title !== undefined) {
      if (!title.trim()) e.title = "Event title is required.";
      else if (title.trim().length < 3) e.title = "Title must be at least 3 characters.";
      else if (title.trim().length > 200) e.title = "Title must be at most 200 characters.";
    }
    if (considerAllTouched || touched.eventType !== undefined) {
      if (!eventType) e.eventType = "Please select an event type.";
    }
    if (considerAllTouched || touched.date !== undefined) {
      if (!date) e.date = "Date is required.";
      else if (!isEdit && date < todayISO()) e.date = "Event date cannot be in the past.";
    }
    if (considerAllTouched || touched.time !== undefined) {
      if (time && !isValidTime(time)) e.time = "Enter a valid time (e.g. 10:00).";
    }
    if (considerAllTouched || touched.location !== undefined) {
      if (!location.trim()) e.location = "Venue / location is required.";
      else if (location.trim().length < 3) e.location = "Location must be at least 3 characters.";
    }
    return e;
  }

  const errors = getValidationErrors();

  const handleSubmit = async () => {
    setTouched({ title: true, eventType: true, date: true, time: true, location: true });
    const submitErrors = getValidationErrors(true);
    if (Object.keys(submitErrors).length > 0) {
      toast({ title: "Please fix the errors below.", variant: "destructive" });
      return;
    }

    try {
      setSubmitting(true);
      if (photosUploading || videoUploading) {
        toast({ title: "Please wait for uploads to finish.", variant: "destructive" });
        return;
      }
      const schedule = scheduleItems.filter((x) => x.time.trim() || x.activity.trim());
      if (isEdit) {
        const updated = await eventsApi.update(Number(editId), {
          title: title.trim(),
          type: eventType,
          date,
          time: time.trim() || undefined,
          location: location.trim(),
          description: description.trim() || undefined,
          schedule,
          photos,
          videoUrl: videoUrl || undefined,
        });
        await queryClient.invalidateQueries({ queryKey: ["event"] });
        await queryClient.invalidateQueries({ queryKey: ["events"] });
        toast({ title: "Event updated", description: "Your changes are live." });
        navigate(`/events/${updated.id}`);
        return;
      }
      const created = await eventsApi.create({
        title: title.trim(),
        type: eventType,
        date,
        time: time.trim() || undefined,
        location: location.trim(),
        description: description.trim() || undefined,
        photos,
        videoUrl: videoUrl || undefined,
        organizerDisplayName: organizerDisplayName.trim() || undefined,
        organizerPhotoUrl: organizerPhotoUrl.trim() || undefined,
        schedule: schedule.length > 0 ? schedule : undefined,
      });

      toast({
        title: "Event Created",
        description: "Your event is now visible to the community.",
      });
      navigate(`/events/${created.id}`);
    } catch (err: unknown) {
      toast({
        title: isEdit ? "Failed to update event" : "Failed to create event",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const addScheduleRow = () => {
    setScheduleItems((prev) => [...prev, { time: "", activity: "" }]);
  };
  const updateSchedule = (index: number, field: "time" | "activity", value: string) => {
    setScheduleItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };
  const removeScheduleRow = (index: number) => {
    setScheduleItems((prev) => prev.filter((_, i) => i !== index));
  };

  const onPickPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      toast({ title: `You can add at most ${MAX_PHOTOS} photos.`, variant: "destructive" });
      return;
    }
    if (files.length > room) {
      toast({ title: `Only ${room} more photo${room === 1 ? "" : "s"} allowed; extra files were skipped.` });
    }
    setPhotosUploading(true);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, room)) {
        if (!file.type.startsWith("image/")) {
          toast({ title: `${file.name} is not an image.`, variant: "destructive" });
          continue;
        }
        try {
          const { url } = await cloudApi.uploadEventImage(file);
          added.push(url);
        } catch (err) {
          toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
        }
      }
      if (added.length > 0) setPhotos((prev) => [...prev, ...added].slice(0, MAX_PHOTOS));
    } finally {
      setPhotosUploading(false);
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
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
    } finally {
      setVideoUploading(false);
    }
  };

  const setTouchedField = (field: string) => () => setTouched((p) => ({ ...p, [field]: true }));

  return (
    <AppLayout title={isEdit ? "Edit Event" : "Create Event"}>
      <div className="p-4 md:p-6 space-y-6 md:space-y-8">
        {/* Header – dashboard style */}
        <div className="rounded-2xl bg-gradient-primary p-5 md:p-6 text-primary-foreground">
          <Link to={isEdit ? `/events/${editId}` : "/events"} className="inline-flex items-center gap-1 text-sm opacity-90 hover:opacity-100 mb-3">
            ← Back
          </Link>
          <h1 className="text-xl md:text-2xl font-bold">{isEdit ? "Edit Event" : "Add Event"}</h1>
          <p className="text-sm opacity-90 mt-1">{isEdit ? "Update the details. RSVPs are kept." : "Create an event and share it with the community."}</p>
        </div>

        {/* Event details card */}
        <Card className="rounded-2xl shadow-card border-0">
          <CardContent className="p-4 md:p-6">
            <SectionHeader title="Event details" subtitle="When, where, and what" className="mb-6" />

            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="event-title">
                  Event Title <RequiredStar />
                </Label>
                <Input
                  id="event-title"
                  placeholder="e.g., Annual Gathering 2026"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={setTouchedField("title")}
                  className={errors.title ? "border-destructive" : ""}
                  maxLength={200}
                />
                {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <Label>Event Type <RequiredStar /></Label>
                <Select value={eventType} onValueChange={(v) => { setEventType(v); setTouched((p) => ({ ...p, eventType: true })); }}>
                  <SelectTrigger className={errors.eventType ? "border-destructive" : ""}>
                    <SelectValue placeholder="Select event type" />
                  </SelectTrigger>
                  <SelectContent>
                    {eventTypes.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.eventType && <p className="text-sm text-destructive">{errors.eventType}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="event-date">Date <RequiredStar /></Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="event-date"
                      type="date"
                      min={todayISO()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      onBlur={setTouchedField("date")}
                      className={`pl-10 ${errors.date ? "border-destructive" : ""}`}
                    />
                  </div>
                  {errors.date && <p className="text-sm text-destructive">{errors.date}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event-time">Time (optional)</Label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="event-time"
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      onBlur={setTouchedField("time")}
                      className={`pl-10 ${errors.time ? "border-destructive" : ""}`}
                    />
                  </div>
                  {errors.time && <p className="text-sm text-destructive">{errors.time}</p>}
                  <p className="text-xs text-muted-foreground">e.g. 10:00 AM – use 24h or pick from clock</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="event-location">Venue / Location <RequiredStar /></Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="event-location"
                    placeholder="Enter venue or full address"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    onBlur={setTouchedField("location")}
                    className={`pl-10 ${errors.location ? "border-destructive" : ""}`}
                  />
                </div>
                {errors.location && <p className="text-sm text-destructive">{errors.location}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="event-desc">Description (optional)</Label>
                <Textarea
                  id="event-desc"
                  placeholder="What’s the event about?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Photos card */}
        <Card className="rounded-2xl shadow-card border-0">
          <CardContent className="p-4 md:p-6">
            <SectionHeader
              title={`Photos (${photos.length} / ${MAX_PHOTOS})`}
              subtitle="Up to 5 photos. The first photo is the cover."
              className="mb-4"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((url, i) => (
                <div key={url + i} className="relative rounded-xl overflow-hidden border border-border bg-muted aspect-video">
                  <img src={url} alt={`Event photo ${i + 1}`} className="h-full w-full object-cover" />
                  {i === 0 && (
                    <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">Cover</span>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                    onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="absolute bottom-1 left-1 right-1 flex justify-between gap-1">
                    <div className="flex gap-1">
                      <button type="button" aria-label="Move left" disabled={i === 0} onClick={() => movePhoto(i, i - 1)} className="rounded bg-black/60 p-1 text-white disabled:opacity-30">
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" aria-label="Move right" disabled={i === photos.length - 1} onClick={() => movePhoto(i, i + 1)} className="rounded bg-black/60 p-1 text-white disabled:opacity-30">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {i !== 0 && (
                      <button type="button" aria-label="Set as cover" onClick={() => movePhoto(i, 0)} className="inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-1 text-[10px] text-white">
                        <Star className="h-3 w-3" /> Cover
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label
                  htmlFor="event-photos-file"
                  className="flex aspect-video cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border text-center hover:border-primary/50 transition-colors"
                >
                  {photosUploading ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : <ImageIcon className="h-6 w-6 text-muted-foreground" />}
                  <span className="mt-1 text-xs text-muted-foreground">{photosUploading ? "Uploading…" : "Add photos"}</span>
                </label>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              id="event-photos-file"
              onChange={onPickPhotos}
              disabled={photosUploading || photos.length >= MAX_PHOTOS}
            />
            <p className="mt-3 text-xs text-muted-foreground">PNG or JPG, up to 15 MB each.</p>
          </CardContent>
        </Card>

        {/* Video card */}
        <Card className="rounded-2xl shadow-card border-0">
          <CardContent className="p-4 md:p-6">
            <SectionHeader title="Video (optional)" subtitle={`One video, MP4 / WebM / MOV, up to ${MAX_VIDEO_MB} MB`} className="mb-4" />
            {videoUrl ? (
              <div className="space-y-3">
                <video src={videoUrl} controls preload="metadata" className="w-full max-h-72 rounded-xl bg-black" />
                <Button type="button" variant="outline" size="sm" onClick={() => setVideoUrl("")}>
                  Remove video
                </Button>
              </div>
            ) : (
              <label
                htmlFor="event-video-file"
                className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-border p-6 text-center hover:border-primary/50 transition-colors"
              >
                {videoUploading ? <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /> : <VideoIcon className="h-8 w-8 text-muted-foreground" />}
                <span className="mt-2 text-sm text-muted-foreground">{videoUploading ? "Uploading video, please wait…" : "Click to upload a video"}</span>
              </label>
            )}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              id="event-video-file"
              onChange={onPickVideo}
              disabled={videoUploading}
            />
          </CardContent>
        </Card>

        {/* Schedule card */}
        <Card className="rounded-2xl shadow-card border-0">
          <CardContent className="p-4 md:p-6">
            <SectionHeader title="Event schedule" subtitle="Optional – time slots and activities" className="mb-4" />
            {scheduleItems.map((item, index) => (
              <div key={index} className="flex gap-2 items-center mb-3">
                <Input
                  type="time"
                  placeholder="Time"
                  value={item.time}
                  onChange={(e) => updateSchedule(index, "time", e.target.value)}
                  className="w-32"
                />
                <Input
                  type="text"
                  placeholder="Activity"
                  value={item.activity}
                  onChange={(e) => updateSchedule(index, "activity", e.target.value)}
                  className="flex-1"
                />
                <Button type="button" variant="ghost" size="icon" onClick={() => removeScheduleRow(index)}>×</Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addScheduleRow} className="gap-1">
              <Plus className="h-4 w-4" />
              Add schedule item
            </Button>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          <Button onClick={handleSubmit} disabled={submitting || loadingEvent || photosUploading || videoUploading}>
            {submitting ? (isEdit ? "Saving…" : "Creating…") : isEdit ? "Save changes" : "Create Event"}
          </Button>
          <Button variant="outline" asChild>
            <Link to={isEdit ? `/events/${editId}` : "/events"}>Cancel</Link>
          </Button>
        </div>
      </div>
    </AppLayout>
  );
}
