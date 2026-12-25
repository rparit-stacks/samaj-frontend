import { Skeleton } from "@/components/ui/skeleton";

/** Matches the layout of PostCard (header, text, media, action row). */
export function FeedPostSkeleton({ withMedia = false }: { withMedia?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card" aria-hidden>
      <div className="flex items-center gap-3 px-4 pt-4">
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-3 w-20 rounded-full" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      <div className="space-y-2 px-4 pt-3">
        <Skeleton className="h-4 w-full rounded-full" />
        <Skeleton className="h-4 w-11/12 rounded-full" />
        <Skeleton className="h-4 w-2/3 rounded-full" />
      </div>
      {withMedia && <Skeleton className="mx-0 mt-3 aspect-[5/4] w-full rounded-none" />}
      <div className="mt-3 flex items-center gap-2 border-t border-border/50 px-2 py-1">
        <Skeleton className="h-9 w-16 rounded-full" />
        <Skeleton className="h-9 w-16 rounded-full" />
        <Skeleton className="h-9 w-10 rounded-full" />
        <Skeleton className="ml-auto h-9 w-10 rounded-full" />
      </div>
    </div>
  );
}

export function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading posts">
      {Array.from({ length: count }).map((_, i) => (
        <FeedPostSkeleton key={i} withMedia={i === 1} />
      ))}
    </div>
  );
}

export function CommentsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24 rounded-full" />
            <Skeleton className="h-4 w-5/6 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
