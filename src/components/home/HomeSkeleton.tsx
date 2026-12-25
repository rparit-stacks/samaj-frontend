import { Skeleton } from "@/components/ui/skeleton";
import { NewsCardSkeleton, EventCardSkeleton } from "@/components/ui/skeleton-loaders";

/** Skeleton blocks that mirror the final Home sections so nothing jumps when data arrives. */

export function GreetingSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-5 w-40 rounded-lg" />
        <Skeleton className="h-4 w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function QuickActionsSkeleton() {
  return (
    <div className="grid grid-cols-4 gap-2 md:grid-cols-8">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center gap-2 py-2">
          <Skeleton className="h-14 w-14 rounded-2xl" />
          <Skeleton className="h-3 w-12 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function SectionHeaderSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <Skeleton className="h-6 w-40 rounded-lg" />
      <Skeleton className="h-5 w-16 rounded-lg" />
    </div>
  );
}

export function NewsSectionSkeleton() {
  return (
    <div className="space-y-3">
      <NewsCardSkeleton variant="featured" />
      <NewsCardSkeleton variant="compact" />
      <NewsCardSkeleton variant="compact" />
    </div>
  );
}

export function EventsSectionSkeleton() {
  return (
    <div className="space-y-3">
      <EventCardSkeleton variant="compact" />
      <EventCardSkeleton variant="compact" />
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading home">
      <GreetingSkeleton />
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="aspect-[16/7] w-full rounded-2xl" />
      <QuickActionsSkeleton />
      <div className="space-y-3">
        <SectionHeaderSkeleton />
        <NewsSectionSkeleton />
      </div>
      <div className="space-y-3">
        <SectionHeaderSkeleton />
        <EventsSectionSkeleton />
      </div>
    </div>
  );
}
