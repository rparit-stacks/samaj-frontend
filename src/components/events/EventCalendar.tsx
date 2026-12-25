import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { EventCard } from "@/components/ui/event-card";
import type { EventItem } from "@/lib/api";
import { todayKey } from "./eventUtils";

function key(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Month grid with a dot under days that have events; tapping a day lists its events below. */
export function EventCalendar({ events }: { events: EventItem[] }) {
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const today = todayKey();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const out: (number | null)[] = Array.from({ length: first }, () => null);
    for (let i = 1; i <= count; i++) out.push(i);
    return out;
  }, [year, month]);

  const byDate = useMemo(() => {
    const m = new Map<string, EventItem[]>();
    for (const e of events) {
      const list = m.get(e.date) ?? [];
      list.push(e);
      m.set(e.date, list);
    }
    return m;
  }, [events]);

  const monthName = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const shift = (n: number) => {
    setCursor(new Date(year, month + n, 1));
    setSelected(null);
  };
  const selectedEvents = selected ? byDate.get(selected) ?? [] : [];

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-border/60 px-2 py-2">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="press flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="text-base font-semibold" aria-live="polite">{monthName}</h2>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="press flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <div className="p-2 md:p-4">
          <div className="mb-1 grid grid-cols-7">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i} className="py-2 text-center text-xs font-medium text-muted-foreground">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (day === null) return <div key={i} />;
              const k = key(year, month, day);
              const count = byDate.get(k)?.length ?? 0;
              const isToday = k === today;
              const isSel = k === selected;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={count === 0}
                  onClick={() => setSelected(isSel ? null : k)}
                  aria-label={`${day} ${monthName}${count ? `, ${count} event${count > 1 ? "s" : ""}` : ""}`}
                  aria-pressed={isSel}
                  className={cn(
                    "press relative flex h-11 flex-col items-center justify-center rounded-xl text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    count === 0 && "text-muted-foreground disabled:opacity-100",
                    count > 0 && !isSel && "bg-primary/10 text-primary",
                    isSel && "bg-primary text-primary-foreground",
                    isToday && !isSel && "ring-1 ring-primary"
                  )}
                >
                  {day}
                  {count > 0 && <span className={cn("absolute bottom-1 h-1 w-1 rounded-full", isSel ? "bg-primary-foreground" : "bg-primary")} />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {selected && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {selectedEvents.map((event) => (
            <EventCard
              key={event.id}
              id={event.id}
              title={event.title}
              type={event.type}
              date={event.date}
              time={event.time ?? undefined}
              location={event.location}
              attendees={event.goingCount}
              image={event.photos?.[0] ?? event.imageUrl ?? undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
