import { Skeleton } from "@/components/ui/skeleton";

/** Matches EmergencyListCard: icon tile + title/chip row, two text lines, meta row, action row. */
export function EmergencyCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card" aria-hidden>
      <div className="flex items-start gap-3">
        <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 flex-1" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    </div>
  );
}

export function EmergencyListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading emergencies">
      {Array.from({ length: count }).map((_, i) => (
        <EmergencyCardSkeleton key={i} />
      ))}
    </div>
  );
}
