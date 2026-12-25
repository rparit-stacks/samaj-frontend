import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock, FileText, ImageIcon, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { eventsApi, userApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { EventFormSkeleton } from "@/components/events/EventSkeletons";
import { EventMediaEditor } from "@/components/events/EventMediaEditor";
import { EVENT_TYPES, todayKey } from "@/components/events/eventUtils";

type ScheduleRow = { time: string; activity: string };

function isValidTime(s: string): boolean {
  if (!s || !s.trim()) return true;
  return /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s.trim());
}

function Section({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export default function CreateEventPage() {
  const { id: editId } = useParams<{ id: string }>();
  const isEdit = !!editId;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const keyboardInset = useKeyboardInset();

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [scheduleItems, setScheduleItems] = useState<ScheduleRow[]>([]);
  const [organizerDisplayName, setOrganizerDisplayName] = useState("");
  const [organizerPhotoUrl, setOrganizerPhotoUrl] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const initialSnapshot = useRef<string | null>(isEdit ? null : "");

  const snapshot = useMemo(
    () => JSON.stringify({ title, eventType, date, time, location, description, photos, videoUrl, scheduleItems }),
    [title, eventType, date, time, location, description, photos, videoUrl, scheduleItems]
  );

  const eventQ = useQuery({
    queryKey: ["event-edit", editId],
    queryFn: () => eventsApi.getById(Number(editId)),
    enabled: isEdit,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const loadedRef = useRef(false);
  useEffect(() => {
    const ev = eventQ.data;
    if (!ev || loadedRef.current) return;
    loadedRef.current = true;
    if (ev.canEdit === false && !ev.isOrganizer) {
      toast({ title: "You cannot edit this event.", variant: "destructive" });
      navigate(`/events/${ev.id}`, { replace: true });
      return;
    }
    const next = {
      title: ev.title,
      eventType: ev.type,
      date: ev.date,
      time: ev.time ?? "",
      location: ev.location,
      description: ev.description ?? "",
      photos: ev.photos && ev.photos.length > 0 ? ev.photos : ev.imageUrl ? [ev.imageUrl] : [],
      videoUrl: ev.videoUrl ?? "",
      scheduleItems: (ev.schedule ?? []).map((x) => ({ time: x.time ?? "", activity: x.activity ?? "" })),
    };
    initialSnapshot.current = JSON.stringify(next);
    setTitle(next.title);
    setEventType(next.eventType);
    setDate(next.date);
    setTime(next.time);
    setLocation(next.location);
    setDescription(next.description);
    setPhotos(next.photos);
    setVideoUrl(next.videoUrl);
    setScheduleItems(next.scheduleItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventQ.data]);

  useEffect(() => {
    if (isEdit) return;
    userApi
      .getProfile()
      .then((p) => {
        if (p?.fullName) setOrganizerDisplayName(p.fullName);
        if (p?.avatarUrl) setOrganizerPhotoUrl(p.avatarUrl);
      })
      .catch((err) => console.warn("Could not prefill organizer from profile", err));
  }, [isEdit]);

  const dirty = initialSnapshot.current !== null && snapshot !== initialSnapshot.current && !saved;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function getValidationErrors(all = false): Record<string, string> {
    const e: Record<string, string> = {};
    if (all || touched.title) {
      if (!title.trim()) e.title = "Enter an event title.";
      else if (title.trim().length < 3) e.title = "Title must be at least 3 characters.";
      else if (title.trim().length > 200) e.title = "Title must be at most 200 characters.";
    }
    if (all || touched.eventType) {
      if (!eventType) e.eventType = "Choose an event type.";
    }
    if (all || touched.date) {
      if (!date) e.date = "Choose a date.";
      else if (!isEdit && date < todayKey()) e.date = "The date cannot be in the past.";
    }
    if (all || touched.time) {
      if (time && !isValidTime(time)) e.time = "Enter a valid time, for example 10:00.";
    }
    if (all || touched.location) {
      if (!location.trim()) e.location = "Enter the venue or address.";
      else if (location.trim().length < 3) e.location = "Location must be at least 3 characters.";
    }
    return e;
  }
  const errors = getValidationErrors();
  const touch = (f: string) => () => setTouched((p) => ({ ...p, [f]: true }));

  const goBack = useCallback(() => navigate(isEdit ? `/events/${editId}` : "/events"), [navigate, isEdit, editId]);

  const handleCancel = async () => {
    if (dirty && !(await confirm({ title: "Discard changes?", description: "Your unsaved changes will be lost.", confirmLabel: "Discard", destructive: true }))) return;
    goBack();
  };

  const handleSubmit = async () => {
    setTouched({ title: true, eventType: true, date: true, time: true, location: true });
    const submitErrors = getValidationErrors(true);
    const firstKey = Object.keys(submitErrors)[0];
    if (firstKey) {
      toast({ title: "Please fix the highlighted fields.", variant: "destructive" });
      const target = { title: "event-title", eventType: "event-type", date: "event-date", time: "event-time", location: "event-location" }[firstKey];
      if (target) document.getElementById(target)?.focus();
      return;
    }
    if (mediaBusy) {
      toast({ title: "Please wait for uploads to finish.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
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
        setSaved(true);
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
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setSaved(true);
      toast({ title: "Event created", description: "Your event is now visible to the community." });
      navigate(`/events/${created.id}`);
    } catch (err) {
      toast({ title: isEdit ? "Could not save changes" : "Could not create event", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const updateSchedule = (index: number, field: keyof ScheduleRow, value: string) =>
    setScheduleItems((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));

  const pageTitle = isEdit ? "Edit event" : "Create event";

  if (isEdit && eventQ.isLoading) {
    return (
      <AppLayout title={pageTitle}>
        <EventFormSkeleton />
      </AppLayout>
    );
  }
  if (isEdit && (eventQ.isError || !eventQ.data)) {
    return (
      <AppLayout title={pageTitle}>
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <ErrorState error={eventQ.error} onRetry={() => eventQ.refetch()} retrying={eventQ.isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const knownType = EVENT_TYPES.some((t) => t.id === eventType.toLowerCase());
  const typeOptions = eventType && !knownType ? [...EVENT_TYPES, { id: eventType, label: eventType }] : EVENT_TYPES;
  const blocked = submitting || mediaBusy;

  return (
    <AppLayout title={pageTitle}>
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-40 md:p-6 md:pb-6">
        <p className="text-sm text-muted-foreground">
          {isEdit ? "Update the details. RSVPs are kept." : "Fill in the details and share the event with the community."}
        </p>

        <Section icon={CalendarDays} title="Basics" subtitle="What and when">
          <div className="space-y-2">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              placeholder="e.g. Annual Gathering 2027"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={touch("title")}
              maxLength={200}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "event-title-err" : undefined}
            />
            <FieldError id="event-title-err" message={errors.title} />
          </div>

          <div className="space-y-2">
            <Label id="event-type-label">Event type</Label>
            <div id="event-type" role="radiogroup" aria-labelledby="event-type-label" tabIndex={-1} className="flex flex-wrap gap-2">
              {typeOptions.map((t) => {
                const selected = eventType.toLowerCase() === t.id.toLowerCase();
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setEventType(t.id);
                      setTouched((p) => ({ ...p, eventType: true }));
                    }}
                    className={cn(
                      "press inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            <FieldError id="event-type-err" message={errors.eventType} />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="event-date">Date</Label>
              <Input
                id="event-date"
                type="date"
                min={isEdit ? undefined : todayKey()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                onBlur={touch("date")}
                aria-invalid={!!errors.date}
                aria-describedby={errors.date ? "event-date-err" : undefined}
              />
              <FieldError id="event-date-err" message={errors.date} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-time">Time (optional)</Label>
              <Input
                id="event-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                onBlur={touch("time")}
                aria-invalid={!!errors.time}
                aria-describedby={errors.time ? "event-time-err" : "event-time-help"}
              />
              {errors.time ? <FieldError id="event-time-err" message={errors.time} /> : <p id="event-time-help" className="text-sm text-muted-foreground">Pick the start time.</p>}
            </div>
          </div>
        </Section>

        <Section icon={MapPin} title="Place" subtitle="Where it takes place">
          <div className="space-y-2">
            <Label htmlFor="event-location">Venue or address</Label>
            <Input
              id="event-location"
              placeholder="e.g. Community Hall, Main Road"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onBlur={touch("location")}
              aria-invalid={!!errors.location}
              aria-describedby={errors.location ? "event-location-err" : "event-location-help"}
            />
            {errors.location ? <FieldError id="event-location-err" message={errors.location} /> : <p id="event-location-help" className="text-sm text-muted-foreground">People can open this in maps, so include the full address.</p>}
          </div>
        </Section>

        <Section icon={FileText} title="Details" subtitle="Description and schedule">
          <div className="space-y-2">
            <Label htmlFor="event-desc">Description (optional)</Label>
            <Textarea id="event-desc" placeholder="e.g. Dress code, what to bring, who is invited" value={description} onChange={(e) => setDescription(e.target.value)} rows={5} />
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">Schedule (optional)</p>
              <p className="text-sm text-muted-foreground">Add time slots so guests know what happens when.</p>
            </div>
            {scheduleItems.map((item, index) => (
              <div key={index} className="space-y-3 rounded-xl border border-border bg-background p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Clock className="h-4 w-4 text-primary" aria-hidden /> Item {index + 1}
                  </span>
                  <Button type="button" variant="ghost" size="icon" className="press h-11 w-11 text-destructive" aria-label={`Remove schedule item ${index + 1}`} onClick={() => setScheduleItems((prev) => prev.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[9rem_1fr]">
                  <div className="space-y-2">
                    <Label htmlFor={`sched-time-${index}`}>Time</Label>
                    <Input id={`sched-time-${index}`} type="time" value={item.time} onChange={(e) => updateSchedule(index, "time", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`sched-act-${index}`}>Activity</Label>
                    <Input id={`sched-act-${index}`} placeholder="e.g. Welcome and lunch" value={item.activity} onChange={(e) => updateSchedule(index, "activity", e.target.value)} />
                  </div>
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" className="press h-12 w-full gap-2 sm:w-auto" onClick={() => setScheduleItems((prev) => [...prev, { time: "", activity: "" }])}>
              <Plus className="h-4 w-4" /> Add schedule item
            </Button>
          </div>
        </Section>

        <Section icon={ImageIcon} title="Media" subtitle="Photos and an optional video">
          <EventMediaEditor photos={photos} setPhotos={setPhotos} videoUrl={videoUrl} setVideoUrl={setVideoUrl} onBusyChange={setMediaBusy} />
        </Section>
      </div>

      {/* Sticky action bar, above the mobile nav */}
      <div
        className="fixed inset-x-0 z-40 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur md:sticky md:bottom-0 md:inset-x-auto md:px-6"
        style={{ bottom: keyboardInset > 0 ? 0 : "calc(3.75rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex max-w-2xl gap-3">
          <Button type="button" variant="outline" className="press h-12 flex-1" onClick={handleCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" className="press h-12 flex-[2] gap-2" onClick={handleSubmit} disabled={blocked}>
            {(submitting || mediaBusy) && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? (isEdit ? "Saving" : "Creating") : mediaBusy ? "Uploading" : isEdit ? "Save changes" : "Create event"}
          </Button>
        </div>
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
