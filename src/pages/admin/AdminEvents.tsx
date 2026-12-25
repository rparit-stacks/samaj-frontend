import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Calendar, Clock, Eye, MapPin, Pencil, Plus, Users, Video } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, StatusChip, AdminListSkeleton } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import { ImageLightbox } from "@/components/ImageLightbox";
import { adminEventsApi, type EventItem } from "@/lib/api";

const cover = (e: EventItem) => e.photos?.[0] ?? e.imageUrl ?? null;

export default function AdminEvents() {
  const [searchQuery, setSearchQuery] = useState("");
  const [analyticsId, setAnalyticsId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

  const listQuery = useQuery({
    queryKey: ["admin", "events", "list"],
    queryFn: () => adminEventsApi.list({ sort: "list" }),
  });
  const events = listQuery.data;

  const analyticsQuery = useQuery({
    queryKey: ["admin", "events", "analytics", analyticsId],
    queryFn: () => adminEventsApi.getAnalytics(analyticsId!),
    enabled: analyticsId != null,
  });
  const analytics = analyticsQuery.data;

  const detailQuery = useQuery({
    queryKey: ["admin", "events", "detail", detailId],
    queryFn: () => adminEventsApi.getById(detailId!),
    enabled: detailId != null,
  });
  const detail = detailQuery.data;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = events ?? [];
    if (!q) return list;
    return list.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.location ?? "").toLowerCase().includes(q) ||
        (e.organizer?.displayName ?? "").toLowerCase().includes(q),
    );
  }, [events, searchQuery]);

  const detailPhotos = detail ? (detail.photos?.length ? detail.photos : detail.imageUrl ? [detail.imageUrl] : []) : [];

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Events"
        description={events ? `${events.length} event${events.length === 1 ? "" : "s"}. Events can be edited at any time after publishing.` : "Create, edit and monitor community events."}
        actions={
          <Button asChild className="press min-h-11">
            <Link to="/events/create"><Plus className="mr-2 h-4 w-4" /> Create event</Link>
          </Button>
        }
      />
      <AdminFilterBar search={searchQuery} onSearchChange={setSearchQuery} searchPlaceholder="Search title, location, organizer" />

      {listQuery.isLoading ? (
        <AdminListSkeleton />
      ) : listQuery.isError ? (
        <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={searchQuery ? "No matching events" : "No events yet"}
          description={searchQuery ? "Try a different search." : "Create the first event for the community."}
          action={searchQuery ? { label: "Clear search", onClick: () => setSearchQuery("") } : undefined}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {filteredEvents.map((event, i) => {
            const img = cover(event);
            const rsvps = event.goingCount + event.interestedCount + event.notGoingCount;
            return (
              <li key={event.id} className="rise-in overflow-hidden rounded-2xl border border-border bg-card shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                {img && (
                  <button type="button" className="press-sm block w-full" onClick={() => setLightbox({ images: event.photos?.length ? event.photos : [img], index: 0 })} aria-label={`View photos of ${event.title}`}>
                    <img src={img} alt="" loading="lazy" className="h-36 w-full object-cover" />
                  </button>
                )}
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip label={event.type} tone="primary" />
                    {event.videoUrl && <StatusChip label="Video" tone="info" />}
                    {(event.photos?.length ?? 0) > 1 && <StatusChip label={`${event.photos?.length} photos`} />}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{event.title}</h2>
                    <p className="truncate text-sm text-muted-foreground">Organizer: {event.organizer?.displayName || "Not shown"}</p>
                  </div>
                  <div className="space-y-1.5 text-sm text-muted-foreground">
                    <p className="flex items-center gap-2"><Calendar className="h-4 w-4 shrink-0" aria-hidden />{event.date}</p>
                    {event.time && <p className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" aria-hidden />{event.time}</p>}
                    <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden />{event.location}</p>
                    <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0" aria-hidden />Going {event.goingCount} · Interested {event.interestedCount} · Not going {event.notGoingCount} ({rsvps})</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Button variant="outline" className="press min-h-11 px-2" onClick={() => setDetailId(event.id)}>
                      <Eye className="mr-1.5 h-4 w-4" aria-hidden /> Details
                    </Button>
                    <Button asChild variant="outline" className="press min-h-11 px-2">
                      <Link to={`/events/${event.id}/edit`}><Pencil className="mr-1.5 h-4 w-4" aria-hidden /> Edit</Link>
                    </Button>
                    <Button variant="outline" className="press min-h-11 px-2" onClick={() => setAnalyticsId(event.id)}>
                      <BarChart3 className="mr-1.5 h-4 w-4" aria-hidden /> RSVPs
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ResponsiveSheet open={analyticsId != null} onOpenChange={(o) => !o && setAnalyticsId(null)} title="RSVP analytics">
        {analyticsQuery.isLoading ? (
          <div className="space-y-3"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-24 w-full rounded-xl" /></div>
        ) : analyticsQuery.isError ? (
          <ErrorState compact error={analyticsQuery.error} onRetry={() => analyticsQuery.refetch()} retrying={analyticsQuery.isRefetching} />
        ) : analytics ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-success/30 bg-success/10 p-3"><p className="text-2xl font-bold">{analytics.goingCount}</p><p className="text-xs">Going</p></div>
              <div className="rounded-xl border border-warning/40 bg-warning/15 p-3"><p className="text-2xl font-bold">{analytics.interestedCount}</p><p className="text-xs">Interested</p></div>
              <div className="rounded-xl border border-border bg-muted p-3"><p className="text-2xl font-bold">{analytics.notGoingCount}</p><p className="text-xs">Not going</p></div>
            </div>
            {analytics.goingAttendees?.length ? (
              <div>
                <p className="mb-2 font-medium">Going ({analytics.goingAttendees.length})</p>
                <ul className="max-h-60 space-y-1 overflow-y-auto text-muted-foreground">
                  {analytics.goingAttendees.map((a) => <li key={a.userId} className="py-1">{a.displayName || "Member"}</li>)}
                </ul>
              </div>
            ) : <p className="text-muted-foreground">Nobody has said they are going yet.</p>}
          </div>
        ) : null}
      </ResponsiveSheet>

      <ResponsiveSheet open={detailId != null} onOpenChange={(o) => !o && setDetailId(null)} title="Event details">
        {detailQuery.isLoading ? (
          <div className="space-y-3"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-24 w-full rounded-xl" /></div>
        ) : detailQuery.isError ? (
          <ErrorState compact error={detailQuery.error} onRetry={() => detailQuery.refetch()} retrying={detailQuery.isRefetching} />
        ) : detail ? (
          <div className="space-y-4 text-sm">
            <div>
              <StatusChip label={detail.type} tone="primary" />
              <h3 className="mt-2 text-lg font-semibold">{detail.title}</h3>
            </div>
            {detailPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {detailPhotos.map((u, idx) => (
                  <button key={u} type="button" className="press overflow-hidden rounded-lg" onClick={() => setLightbox({ images: detailPhotos, index: idx })} aria-label={`Open photo ${idx + 1} full screen`}>
                    <img src={u} alt={`${detail.title} photo ${idx + 1}`} className="h-20 w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            {detail.videoUrl && (
              <div>
                <p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground"><Video className="h-3.5 w-3.5" /> Video</p>
                <video src={detail.videoUrl} controls playsInline preload="metadata" className="w-full rounded-xl bg-black" />
              </div>
            )}
            <div className="space-y-1.5 text-muted-foreground">
              <p className="flex items-center gap-2"><Calendar className="h-4 w-4" aria-hidden />{detail.date}</p>
              {detail.time && <p className="flex items-center gap-2"><Clock className="h-4 w-4" aria-hidden />{detail.time}</p>}
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4" aria-hidden />{detail.location}</p>
            </div>
            {detail.description && <p className="whitespace-pre-wrap">{detail.description}</p>}
            {detail.schedule?.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Schedule</p>
                <ul className="list-disc space-y-1 pl-5">
                  {detail.schedule.map((s, idx) => <li key={idx}><span className="font-medium">{s.activity}</span>{s.time ? ` · ${s.time}` : ""}</li>)}
                </ul>
              </div>
            )}
            <Button asChild className="press min-h-11 w-full"><Link to={`/events/${detail.id}/edit`}><Pencil className="mr-2 h-4 w-4" /> Edit event</Link></Button>
          </div>
        ) : null}
      </ResponsiveSheet>

      <ImageLightbox
        open={lightbox != null}
        images={(lightbox?.images ?? []).map((url) => ({ url }))}
        startIndex={lightbox?.index ?? 0}
        onClose={() => setLightbox(null)}
      />
    </AdminLayout>
  );
}
