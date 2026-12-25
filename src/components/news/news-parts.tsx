import { Link } from "react-router-dom";
import { Pin, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { NewsCardSkeleton } from "@/components/ui/skeleton-loaders";
import type { NewsItem } from "@/lib/api";

export function formatNewsDate(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function isRecentNews(publishedAt: string | null) {
  if (!publishedAt) return false;
  const diffDays = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24);
  return diffDays <= 7;
}

export interface NewsChip {
  id: number | "all";
  label: string;
}

/** Horizontal, snapping category filter chips (44 px tall). */
export function NewsCategoryChips({
  chips,
  selected,
  onSelect,
}: {
  chips: NewsChip[];
  selected: number | "all";
  onSelect: (id: number | "all") => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filter news by category"
      className="-mx-4 flex snap-x snap-proximity gap-2 overflow-x-auto px-4 py-1 scrollbar-hide md:mx-0 md:px-0"
    >
      {chips.map((chip) => {
        const active = selected === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(chip.id)}
            className={cn(
              "press snap-start shrink-0 select-none rounded-full border px-5 text-sm font-semibold transition-colors",
              "h-11 min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-foreground active:bg-muted",
            )}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}

export function NewsChipsSkeleton() {
  return (
    <div className="-mx-4 flex gap-2 overflow-hidden px-4 py-1 md:mx-0 md:px-0" aria-hidden>
      {[72, 104, 92, 120, 88].map((w, i) => (
        <Skeleton key={i} className="h-11 shrink-0 rounded-full" style={{ width: w }} />
      ))}
    </div>
  );
}

/** Large pinned/featured story. Image is used only when the API provides one. */
export function FeaturedNewsCard({ item }: { item: NewsItem }) {
  const hasImage = Boolean(item.imageUrl);
  return (
    <Link
      to={`/news/${item.id}`}
      className="press-sm group block overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {hasImage ? (
        <div className="relative aspect-[16/9] w-full bg-muted">
          <OptimizedImage
            src={item.imageUrl as string}
            alt=""
            containerClassName="absolute inset-0"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 space-y-2 p-4 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="gap-1 bg-secondary text-secondary-foreground">
                <Pin className="h-3 w-3" aria-hidden />
                Pinned
              </Badge>
              {item.categoryName && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium backdrop-blur">
                  {item.categoryName}
                </span>
              )}
            </div>
            <h2 className="line-clamp-3 text-xl font-bold leading-snug">{item.title}</h2>
            <p className="text-xs text-white/85">{formatNewsDate(item.publishedAt)}</p>
          </div>
        </div>
      ) : (
        <div className="relative space-y-2 bg-gradient-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1 bg-secondary text-secondary-foreground">
              <Pin className="h-3 w-3" aria-hidden />
              Pinned
            </Badge>
            {item.categoryName && (
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium">{item.categoryName}</span>
            )}
          </div>
          <h2 className="line-clamp-3 text-xl font-bold leading-snug">{item.title}</h2>
          <p className="text-xs text-primary-foreground/85">{formatNewsDate(item.publishedAt)}</p>
        </div>
      )}
      {item.summary && (
        <div className="flex items-start gap-2 p-4">
          <p className="line-clamp-2 flex-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
          <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </div>
      )}
    </Link>
  );
}

export function FeaturedNewsSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card" aria-hidden>
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="space-y-2 p-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

export function NewsListSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading news">
      <FeaturedNewsSkeleton />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <NewsCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
