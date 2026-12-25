import { ChevronRight, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { NotificationDto } from "@/lib/api";
import { FILTERS, formatRelativeTime, styleForType, type FilterKey } from "./notificationUtils";

export function NotificationRow({
  n, onOpen, index = 0, busy,
}: { n: NotificationDto; onOpen: (n: NotificationDto) => void; index?: number; busy?: boolean }) {
  const { icon: Icon, tone } = styleForType(n.type);
  const time = formatRelativeTime(n.createdAt);
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      aria-label={`${n.read ? "" : "Unread. "}${n.title}`}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      className={cn(
        "press tap-target rise-in relative flex w-full items-start gap-3 px-4 py-3 min-h-[64px] text-left select-none",
        "transition-colors active:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !n.read ? "bg-primary/5" : "bg-card",
      )}
    >
      <span className={cn("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={cn("block text-[15px] leading-snug line-clamp-2", n.read ? "font-medium text-foreground/80" : "font-semibold text-foreground")}>
            {n.title}
          </span>
          {busy ? (
            <Loader2 className="mt-1 h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
          ) : !n.read ? (
            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          ) : null}
        </span>
        {n.body && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground line-clamp-2">{n.body}</span>}
        {time && <span className="mt-1 block text-xs text-muted-foreground">{time}</span>}
      </span>
      {n.link?.trim() && <ChevronRight className="mt-3 h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />}
    </button>
  );
}

export function GroupHeading({ label, count }: { label: string; count: number }) {
  return (
    <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-background/95 px-5 py-2 backdrop-blur-md">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h2>
      <span className="text-xs text-muted-foreground">{count}</span>
    </div>
  );
}

export function FilterChips({
  value, onChange, unreadCount,
}: { value: FilterKey; onChange: (v: FilterKey) => void; unreadCount: number }) {
  return (
    <div role="radiogroup" aria-label="Filter notifications" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {FILTERS.map((f) => {
        const on = value === f.value;
        return (
          <button
            key={f.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(f.value)}
            className={cn(
              "press tap-target inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground",
            )}
          >
            {f.label}
            {f.value === "unread" && unreadCount > 0 && (
              <span className={cn("rounded-full px-1.5 text-xs", on ? "bg-primary-foreground/20" : "bg-primary/10 text-primary")}>
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationsSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card" aria-busy="true" aria-label="Loading notifications">
      <div className="border-b border-border/60 px-4 py-2">
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="divide-y divide-border/60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex min-h-[64px] items-start gap-3 px-4 py-3">
            <Skeleton className="mt-0.5 h-10 w-10 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3.5 w-11/12" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
