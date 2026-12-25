import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight, Clock, CheckCircle2, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AchievementDetailDto } from "@/lib/api";
import { achievedDateOf, categoryOf, initialsOf, photosOf, statusMeta } from "./achievement-utils";

const STATUS_ICON = { APPROVED: CheckCircle2, PENDING: Clock, REJECTED: XCircle } as const;

export function StatusChip({ status, className }: { status: string; className?: string }) {
  const m = statusMeta(status);
  const Icon = STATUS_ICON[status?.toUpperCase() as keyof typeof STATUS_ICON];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", m.tone, className)}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
      {m.label}
    </span>
  );
}

/** Photo with a fixed aspect ratio, else the person's avatar, else initials on a soft tile. */
export function AchievementThumb({ a, className }: { a: AchievementDetailDto; className?: string }) {
  const photo = photosOf(a)[0];
  const src = photo ?? a.userAvatarUrl ?? undefined;
  return (
    <div className={cn("relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-secondary/20", className)} aria-hidden>
      {src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-primary/10 text-xl font-bold text-primary">{initialsOf(a.userName || "")}</div>
      )}
    </div>
  );
}

export function AchievementCard({ a, index, showStatus }: { a: AchievementDetailDto; index: number; showStatus: boolean }) {
  const date = achievedDateOf(a);
  const category = categoryOf(a);
  return (
    <li className="rise-in" style={{ "--i": Math.min(index, 7) } as React.CSSProperties}>
      <Link
        to={`/achievements/${a.id}`}
        className="press-sm flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AchievementThumb a={a} />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{a.headline}</h3>
          {a.userName && <p className="truncate text-sm text-muted-foreground">{a.userName}</p>}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {category && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{category}</span>}
            {date && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                {date.getFullYear()}
              </span>
            )}
            {showStatus && <StatusChip status={a.status} />}
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

export function AchievementListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <ul className="space-y-3" role="status" aria-label="Loading achievements">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card">
          <Skeleton className="h-20 w-20 shrink-0 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AchievementDetailSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading achievement">
      <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
      <div className="space-y-3">
        <Skeleton className="h-7 w-3/4" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-full" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

