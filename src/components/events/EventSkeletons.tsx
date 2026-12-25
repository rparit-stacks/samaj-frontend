import { Skeleton } from "@/components/ui/skeleton";
import { EventCardSkeleton } from "@/components/ui/skeleton-loaders";

export function EventsListSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading events">
      {[0, 1].map((g) => (
        <div key={g} className="space-y-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-14 w-14 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <EventCardSkeleton />
            {g === 0 && <EventCardSkeleton />}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventDetailSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading event">
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
      <div className="space-y-3">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-8 w-3/4" />
      </div>
      <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export function EventFormSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading event">
      {[0, 1, 2].map((s) => (
        <div key={s} className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 md:p-6">
          <Skeleton className="h-5 w-32" />
          {[0, 1].map((f) => (
            <div key={f} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
