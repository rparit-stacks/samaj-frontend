import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Layers, ListFilter, Plus } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { EventCard } from "@/components/ui/event-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { eventsApi } from "@/lib/api";
import type { EventItem } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { DateTile } from "@/components/events/DateTile";
import { EventCalendar } from "@/components/events/EventCalendar";
import { EventsListSkeleton } from "@/components/events/EventSkeletons";
import { EVENT_TYPES, longDate, todayKey, typeLabel } from "@/components/events/eventUtils";

type Segment = "upcoming" | "past" | "calendar";
type GroupBy = "date" | "type";

const SEGMENTS: { id: Segment; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "calendar", label: "Calendar" },
];

const FILTERS = [{ id: "all", label: "All" }, ...EVENT_TYPES];

function rsvpOf(e: EventItem): "going" | "interested" | "not_going" | null {
  const s = e.currentUserRsvpStatus;
  return s === "going" || s === "interested" || s === "not_going" ? s : null;
}

function Card({ event, index }: { event: EventItem; index: number }) {
  return (
    <div className="rise-in" style={{ "--i": Math.min(index, 7) } as React.CSSProperties}>
      <EventCard
        id={event.id}
        title={event.title}
        type={event.type}
        date={event.date}
        time={event.time ?? undefined}
        location={event.location}
        attendees={event.goingCount}
        rsvpStatus={rsvpOf(event)}
        image={event.photos?.[0] ?? event.imageUrl ?? undefined}
      />
    </div>
  );
}

export default function Events() {
  const { isAuthenticated } = useAuth();
  const [segment, setSegment] = useState<Segment>("upcoming");
  const [groupBy, setGroupBy] = useState<GroupBy>("date");
  const [selectedType, setSelectedType] = useState("all");

  const sort = groupBy === "type" && segment !== "calendar" ? "topic" : "list";
  const typeParam = selectedType === "all" ? undefined : selectedType;

  const { data: events = [], isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["events", sort, typeParam],
    queryFn: () => eventsApi.list({ sort, type: typeParam }),
  });

  const filtered = useMemo(
    () => events.filter((e) => selectedType === "all" || e.type.toLowerCase() === selectedType),
    [events, selectedType]
  );

  const groups = useMemo(() => {
    const today = todayKey();
    const scoped = filtered.filter((e) => (segment === "past" ? e.date < today : e.date >= today));
    const sorted = [...scoped].sort((a, b) =>
      segment === "past" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
    const map = new Map<string, EventItem[]>();
    for (const e of sorted) {
      const k = groupBy === "date" ? e.date : e.type.toLowerCase();
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return Array.from(map.entries());
  }, [filtered, segment, groupBy]);

  const emptyCopy =
    selectedType !== "all"
      ? { title: "No matching events", description: `There are no ${segment === "past" ? "past" : "upcoming"} ${typeLabel(selectedType).toLowerCase()} events.` }
      : segment === "past"
        ? { title: "No past events", description: "Events that have taken place will appear here." }
        : { title: "No upcoming events", description: "Nothing is scheduled yet. Be the first to organise a gathering." };

  const createButton = isAuthenticated && (
    <Button asChild className="hidden gap-2 md:inline-flex">
      <Link to="/events/create">
        <Plus className="h-4 w-4" /> Create event
      </Link>
    </Button>
  );

  let content: React.ReactNode;
  if (isLoading) {
    content = <EventsListSkeleton />;
  } else if (isError) {
    content = <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />;
  } else if (segment === "calendar") {
    content = <EventCalendar events={filtered} />;
  } else if (groups.length === 0) {
    content = (
      <div className="rounded-2xl border border-border/60 bg-card">
        <EmptyState
          icon="calendar"
          title={emptyCopy.title}
          description={emptyCopy.description}
          action={selectedType !== "all" ? { label: "Show all types", onClick: () => setSelectedType("all") } : undefined}
        />
        {selectedType === "all" && isAuthenticated && segment === "upcoming" && (
          <div className="flex justify-center pb-8">
            <Button asChild className="gap-2">
              <Link to="/events/create">
                <Plus className="h-4 w-4" /> Create event
              </Link>
            </Button>
          </div>
        )}
      </div>
    );
  } else {
    let counter = 0;
    content = (
      <div className="space-y-8">
        {groups.map(([key, items]) => (
          <section key={key} aria-label={groupBy === "date" ? longDate(key) : typeLabel(key)} className="space-y-3">
            <div className="flex items-center gap-3">
              {groupBy === "date" ? (
                <>
                  <DateTile date={key} />
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold leading-tight">{longDate(key)}</h2>
                    <p className="text-sm text-muted-foreground">
                      {items.length} event{items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Layers className="h-6 w-6" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold leading-tight">{typeLabel(key)}</h2>
                    <p className="text-sm text-muted-foreground">
                      {items.length} event{items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((event) => (
                <Card key={event.id} event={event} index={counter++} />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <AppLayout title="Events" pullToRefresh={async () => { await refetch(); }}>
      <div className="mx-auto max-w-6xl">
        <div className="sticky top-0 z-20 space-y-3 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="hidden md:block">
              <h1 className="text-2xl font-bold">Events</h1>
              <p className="text-sm text-muted-foreground">Community gatherings and celebrations</p>
            </div>
            <div role="radiogroup" aria-label="Show events" className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-muted p-1 md:max-w-sm md:flex-none">
              {SEGMENTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={segment === s.id}
                  onClick={() => setSegment(s.id)}
                  className={cn(
                    "press min-h-[40px] rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    segment === s.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {createButton}
          </div>

          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 scrollbar-hide md:mx-0 md:px-0">
            {segment !== "calendar" && (
              <button
                type="button"
                aria-label={groupBy === "date" ? "Grouped by date. Tap to group by type" : "Grouped by type. Tap to group by date"}
                onClick={() => setGroupBy((g) => (g === "date" ? "type" : "date"))}
                className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {groupBy === "date" ? <CalendarDays className="h-4 w-4 text-primary" /> : <ListFilter className="h-4 w-4 text-primary" />}
                {groupBy === "date" ? "By date" : "By type"}
              </button>
            )}
            {FILTERS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={selectedType === t.id}
                onClick={() => setSelectedType(t.id)}
                className={cn(
                  "press inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedType === t.id ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 pb-24 md:p-6 md:pb-6">{content}</div>
      </div>

      {isAuthenticated && (
        <Link
          to="/events/create"
          aria-label="Create event"
          className="press fixed right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:hidden"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <Plus className="h-5 w-5" /> Create
        </Link>
      )}
    </AppLayout>
  );
}
