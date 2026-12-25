import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the final profile layout (cover, avatar, name, actions, tab bar, cards) so nothing jumps on load. */
export function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-40 w-full rounded-none sm:h-52 md:rounded-b-3xl" />
      <div className="px-4">
        <Skeleton className="-mt-12 h-24 w-24 rounded-full border-4 border-background" />
        <div className="mt-3 space-y-2">
          <Skeleton className="h-7 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      </div>
      <div className="mt-5 flex gap-6 border-b border-border px-4 py-3">
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-14" />
      </div>
      <div className="space-y-4 px-4 py-4">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    </div>
  );
}

/** Compact skeleton for a tab section that is still loading. */
export function ProfileListSkeleton({ grid = false }: { grid?: boolean }) {
  return grid ? (
    <div className="grid grid-cols-3 gap-1.5" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="aspect-square rounded-xl" />
      ))}
    </div>
  ) : (
    <div className="space-y-2.5" aria-busy="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-[72px] rounded-2xl" />
      ))}
    </div>
  );
}
