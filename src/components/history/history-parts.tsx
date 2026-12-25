import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/ui/optimized-image";
import type { HistoryDto } from "@/lib/api";

export function formatHistoryDate(d: string | null | undefined, long = false) {
  if (!d) return "";
  const date = new Date(d + "T12:00:00");
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleDateString("en-IN", {
    ...(long ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: long ? "long" : "short",
    year: "numeric",
  });
}

export function historyYear(d: string | null | undefined) {
  const y = d ? new Date(d + "T12:00:00").getFullYear() : NaN;
  return Number.isNaN(y) ? "" : String(y);
}

/** "FOUNDING" -> "Founding" */
export function typeLabel(t: string | null | undefined) {
  if (!t) return "";
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase().replace(/_/g, " ");
}

export function TypeBadge({ type, className }: { type: string; className?: string }) {
  if (!type) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary",
        className,
      )}
    >
      {typeLabel(type)}
    </span>
  );
}

/** One timeline entry: dot on the rail plus a tappable card. */
export function HistoryTimelineItem({ h, index }: { h: HistoryDto; index: number }) {
  const time = h.time ? ` · ${h.time}` : "";
  return (
    <li className={cn("relative pl-7", index < 8 && "rise-in")} style={{ "--i": index } as React.CSSProperties}>
      <span
        aria-hidden
        className="absolute left-0 top-6 h-3.5 w-3.5 rounded-full border-[3px] border-background bg-primary ring-1 ring-primary/30"
      />
      <Link
        to={`/history/${h.id}`}
        className="press-sm block overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {h.imageUrl && (
          <div className="aspect-[16/9] w-full bg-muted">
            <OptimizedImage
              src={h.imageUrl}
              alt=""
              containerClassName="h-full w-full"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="space-y-2 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={h.type} />
            <span className="text-xs text-muted-foreground">
              {formatHistoryDate(h.date)}
              {time}
            </span>
          </div>
          <h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground">{h.title}</h2>
          {h.location && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
              <span className="line-clamp-1">{h.location}</span>
            </p>
          )}
          {h.description && (
            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{h.description}</p>
          )}
          <span className="inline-flex min-h-8 items-center gap-0.5 text-sm font-semibold text-primary">
            Read more <ChevronRight className="h-4 w-4" aria-hidden />
          </span>
        </div>
      </Link>
    </li>
  );
}

export function YearMarker({ year }: { year: string }) {
  return (
    <li className="relative pl-7 pt-2" aria-hidden>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-sm font-bold text-secondary-foreground">
        <BookOpen className="h-3.5 w-3.5" />
        {year}
      </span>
    </li>
  );
}

export function HistoryListSkeleton() {
  return (
    <ul className="space-y-4 border-l-2 border-border/70 ml-[6px]" role="status" aria-label="Loading history">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="relative pl-7">
          <Skeleton className="absolute -left-[8px] top-6 h-3.5 w-3.5 rounded-full" />
          <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function HistoryDetailSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading history entry">
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="space-y-3 pt-2">
        {[100, 96, 100, 82, 60].map((w, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}
