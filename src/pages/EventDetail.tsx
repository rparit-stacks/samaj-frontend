import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock, ExternalLink, Mail, MapPin, Pencil, Phone, Share2, User, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { eventsApi, userApi } from "@/lib/api";
import type { EventAttendeeInfo } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { buildShareUrl } from "@/lib/shareLinks";
import { cn } from "@/lib/utils";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { DateTile } from "@/components/events/DateTile";
import { EventDetailSkeleton } from "@/components/events/EventSkeletons";
import { RsvpControl, type RsvpValue } from "@/components/events/RsvpControl";
import { initialsOf, longDate, mapsUrl, typeLabel } from "@/components/events/eventUtils";

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="text-base font-medium leading-snug">{children}</div>
      </div>
    </div>
  );
}

function AttendeeList({ title, tone, people }: { title: string; tone: string; people: EventAttendeeInfo[] }) {
  if (people.length === 0) return null;
  return (
    <div>
      <h3 className={cn("mb-2 text-sm font-semibold", tone)}>{title}</h3>
      <ul className="space-y-2">
        {people.map((a, i) => (
          <li key={a.userId || i} className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={a.photoUrl ?? undefined} alt="" />
              <AvatarFallback className="text-sm">{initialsOf(a.displayName) || "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{a.displayName ?? "Attendee"}</p>
              {a.email && (
                <a href={`mailto:${a.email}`} className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <Mail className="h-3 w-3 shrink-0" />
                  <span className="truncate">{a.email}</span>
                </a>
              )}
              {a.phone && (
                <a href={`tel:${a.phone}`} className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Phone className="h-3 w-3 shrink-0" />
                  {a.phone}
                </a>
              )}
            </div>
            {a.userId && (
              <Button asChild variant="ghost" size="sm" className="gap-1">
                <Link to={`/user/${a.userId}`}>
                  <User className="h-4 w-4" />
                  Profile
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [pendingRsvp, setPendingRsvp] = useState<RsvpValue | null>(null);
  const eventId = id ? parseInt(id, 10) : NaN;
  const validId = Number.isInteger(eventId);
  const shareUrl = buildShareUrl(`/events/${eventId}`);

  const { data: event, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => eventsApi.getById(eventId),
    enabled: validId,
  });

  const analyticsQ = useQuery({
    queryKey: ["event-analytics", eventId],
    queryFn: () => eventsApi.getAnalytics(eventId),
    enabled: validId && !!event?.isOrganizer,
  });
  const analytics = analyticsQ.data;

  const rsvpMutation = useMutation({
    mutationFn: ({ status, displayName, photoUrl }: { status: string; displayName?: string; photoUrl?: string }) =>
      eventsApi.rsvp(eventId, { status, displayName, photoUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      queryClient.invalidateQueries({ queryKey: ["event-analytics", eventId] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast({ title: "RSVP updated" });
    },
    onError: (err: unknown) => {
      toast({ title: "Could not update your RSVP", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => setPendingRsvp(null),
  });

  const handleRsvp = async (status: RsvpValue) => {
    if (pendingRsvp) return;
    setPendingRsvp(status);
    let displayName: string | undefined;
    let photoUrl: string | undefined;
    try {
      const profile = await userApi.getProfile();
      if (profile?.fullName) displayName = profile.fullName;
      if (profile?.avatarUrl) photoUrl = profile.avatarUrl;
    } catch (err) {
      // The RSVP itself does not need the profile; continue without a display name.
      console.warn("Could not load profile for RSVP", err);
    }
    rsvpMutation.mutate({ status, displayName, photoUrl });
  };

  if (!validId) {
    return (
      <AppLayout title="Event">
        <EmptyState icon="calendar" title="Event not found" description="This link does not point to an event." action={{ label: "Browse events", onClick: () => navigate("/events") }} />
      </AppLayout>
    );
  }

  if (isLoading) {
    return (
      <AppLayout title="Event">
        <EventDetailSkeleton />
      </AppLayout>
    );
  }

  if (isError || !event) {
    return (
      <AppLayout title="Event">
        <div className="mx-auto max-w-3xl p-4 md:p-6">
          <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const galleryPhotos = event.photos && event.photos.length > 0 ? event.photos : event.imageUrl ? [event.imageUrl] : [];
  const cover = galleryPhotos[0];
  const canEdit = !!(event.canEdit || event.isOrganizer);
  const current = (["going", "interested", "not_going"] as const).find((s) => s === event.currentUserRsvpStatus) ?? null;
  const shownRsvp = pendingRsvp ?? current;
  const organizerName = event.organizer?.displayName || "Organizer";
  const attendees = event.goingAttendees ?? [];

  return (
    <AppLayout title={event.title} pullToRefresh={async () => { await refetch(); }}>
      <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
        {/* Hero */}
        <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-gradient-primary shadow-card md:aspect-[2/1]">
          {cover ? (
            <button
              type="button"
              className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              aria-label="Open photo full screen"
              onClick={() => setLightboxIndex(0)}
            >
              <OptimizedImage src={cover} alt={event.title} containerClassName="h-full w-full" className="h-full w-full object-cover" showSkeleton />
            </button>
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <DateTile date={event.date} size="lg" tone="onDark" />
            </div>
          )}
          {cover && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent" />}
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-primary shadow">
            {typeLabel(event.type)}
          </span>
          {cover && <DateTile date={event.date} tone="onDark" className="pointer-events-none absolute bottom-3 left-3" />}
        </div>

        <div className="space-y-3">
          <h1 className="text-2xl font-bold leading-tight md:text-3xl">{event.title}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="gap-2" onClick={() => setShareOpen(true)}>
              <Share2 className="h-4 w-4" />
              Share
            </Button>
            {canEdit && (
              <Button asChild variant="outline" className="gap-2">
                <Link to={`/events/${event.id}/edit`}>
                  <Pencil className="h-4 w-4" />
                  Edit event
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* When / where */}
        <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <InfoRow icon={CalendarDays} label="Date">{longDate(event.date)}</InfoRow>
          {event.time && <InfoRow icon={Clock} label="Time">{event.time}</InfoRow>}
          {event.location && (
            <InfoRow icon={MapPin} label="Location">
              <a
                href={mapsUrl(event.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{event.location}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="sr-only">(opens in maps)</span>
              </a>
            </InfoRow>
          )}
        </div>

        {/* RSVP */}
        <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
              <Users className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{event.goingCount} attending</p>
            </div>
            {attendees.length > 0 && (
              <div className="flex -space-x-2">
                {attendees.slice(0, 5).map((a, i) => (
                  <Avatar key={a.userId || i} className="h-8 w-8 border-2 border-card">
                    <AvatarImage src={a.photoUrl ?? undefined} alt="" />
                    <AvatarFallback className="text-xs">{initialsOf(a.displayName) || "?"}</AvatarFallback>
                  </Avatar>
                ))}
              </div>
            )}
          </div>
          {!event.isOrganizer && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Will you attend?</p>
              <RsvpControl value={shownRsvp} pending={pendingRsvp} onSelect={handleRsvp} />
            </div>
          )}
        </div>

        {/* Description */}
        {event.description && (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">About this event</h2>
            <p className="whitespace-pre-line text-base leading-relaxed text-foreground/80">{event.description}</p>
          </section>
        )}

        {/* Schedule */}
        {event.schedule && event.schedule.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Schedule</h2>
            <ol className="relative space-y-4 border-l-2 border-primary/20 pl-5 ml-2">
              {event.schedule.map((item, index) => (
                <li key={index} className="relative">
                  <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-card bg-primary" aria-hidden />
                  {item.time && <p className="text-sm font-semibold text-primary">{item.time}</p>}
                  <p className="text-base">{item.activity}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Photos strip */}
        {galleryPhotos.length > 1 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Photos</h2>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide md:mx-0 md:px-0">
              {galleryPhotos.map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  aria-label={`Open photo ${i + 1} of ${galleryPhotos.length} full screen`}
                  onClick={() => setLightboxIndex(i)}
                  className="press h-24 w-36 shrink-0 overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <img src={url} alt={`${event.title} photo ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </section>
        )}
        {galleryPhotos.length > 0 && (
          <ImageLightbox
            images={galleryPhotos.map((url, i) => ({ url, alt: `${event.title} photo ${i + 1}` }))}
            startIndex={lightboxIndex ?? 0}
            open={lightboxIndex !== null}
            onClose={() => setLightboxIndex(null)}
          />
        )}

        {/* Video */}
        {event.videoUrl && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Video</h2>
            <div className="aspect-video overflow-hidden rounded-2xl bg-black">
              <video src={event.videoUrl} controls preload="metadata" playsInline poster={cover} className="h-full w-full" />
            </div>
          </section>
        )}

        {/* Organizer */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Organised by</h2>
          {(() => {
            const inner = (
              <div className={cn("flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card", event.organizer?.userId && "press-sm")}>
                <Avatar className="h-12 w-12">
                  <AvatarImage src={event.organizer?.photoUrl ?? undefined} alt="" />
                  <AvatarFallback className="bg-primary text-primary-foreground">{initialsOf(event.organizer?.displayName) || "OR"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-medium">{organizerName}</p>
                  <p className="text-sm text-muted-foreground">Event organiser</p>
                </div>
              </div>
            );
            return event.organizer?.userId ? (
              <Link to={`/user/${event.organizer.userId}`} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {inner}
              </Link>
            ) : (
              inner
            );
          })()}
        </section>

        {/* Organizer analytics */}
        {event.isOrganizer && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Responses</h2>
            {analyticsQ.isLoading ? (
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : analyticsQ.isError ? (
              <ErrorState compact error={analyticsQ.error} onRetry={() => analyticsQ.refetch()} retrying={analyticsQ.isRefetching} />
            ) : analytics ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Going", n: analytics.goingCount, c: "text-success" },
                    { label: "Maybe", n: analytics.interestedCount, c: "text-foreground" },
                    { label: "Not going", n: analytics.notGoingCount, c: "text-muted-foreground" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-2xl border border-border/60 bg-card p-3 text-center shadow-card">
                      <p className={cn("text-2xl font-bold tabular-nums", s.c)}>{s.n}</p>
                      <p className="text-sm text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-5">
                  <AttendeeList title={`Going (${analytics.goingCount})`} tone="text-success" people={analytics.goingAttendees ?? []} />
                  <AttendeeList title={`Maybe (${analytics.interestedCount})`} tone="text-foreground" people={analytics.interestedAttendees ?? []} />
                  {!analytics.goingAttendees?.length && !analytics.interestedAttendees?.length && (
                    <p className="text-sm text-muted-foreground">No responses yet.</p>
                  )}
                </div>
              </>
            ) : null}
          </section>
        )}
      </div>

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={event.title} url={shareUrl} />
    </AppLayout>
  );
}
