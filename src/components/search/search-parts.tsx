import { useCallback, useEffect, useState } from "react";
import type React from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Clock, Search as SearchIcon, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { SearchCategoryResponse, SearchResultDto } from "@/lib/api";

export type ServiceUi = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
};

/** Case-insensitive highlight of the typed query inside a text. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-secondary/40 px-0.5 text-foreground">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function SearchResultRow({
  result,
  ui,
  query,
  last,
}: {
  result: SearchResultDto;
  ui: ServiceUi;
  query: string;
  last?: boolean;
}) {
  const Icon = ui.icon;
  const hasImage = (result.imageUrl ?? "").trim().length > 0;
  const subtitle = (result.subtitle ?? "").trim();
  return (
    <Link
      to={result.link}
      className={cn(
        "press flex min-h-[64px] items-center gap-3 px-3 py-3 active:bg-muted/60",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !last && "border-b border-border/50",
      )}
    >
      {hasImage ? (
        <Avatar className="h-11 w-11 shrink-0">
          <AvatarImage src={result.imageUrl ?? undefined} alt={result.title} />
          <AvatarFallback className="bg-primary/10 text-primary">
            {result.title?.slice(0, 1)?.toUpperCase() ?? "?"}
          </AvatarFallback>
        </Avatar>
      ) : (
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", ui.tone)}>
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold leading-tight">
          <Highlight text={result.title ?? ""} query={query} />
        </p>
        {subtitle && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            <Highlight text={subtitle} query={query} />
          </p>
        )}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export function CategorySection({
  category,
  ui,
  query,
  index = 0,
}: {
  category: SearchCategoryResponse;
  ui: ServiceUi;
  query: string;
  index?: number;
}) {
  const Icon = ui.icon;
  if (category.results.length === 0) return null;
  return (
    <section className="rise-in" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", ui.tone)}>
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="text-base font-bold">{ui.label}</h2>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
          {category.results.length}
        </span>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {category.results.map((r, i) => (
          <SearchResultRow
            key={r.service + ":" + r.id}
            result={r}
            ui={ui}
            query={query}
            last={i === category.results.length - 1}
          />
        ))}
      </div>
    </section>
  );
}

/** Skeleton matching CategorySection + SearchResultRow sizes. */
export function SearchResultsSkeleton({ sections = 2, rows = 3 }: { sections?: number; rows?: number }) {
  return (
    <div className="space-y-5" role="status" aria-label="Searching">
      {Array.from({ length: sections }).map((_, s) => (
        <div key={s}>
          <div className="mb-2 flex items-center gap-2 px-1">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {Array.from({ length: rows }).map((__, i) => (
              <div
                key={i}
                className={cn("flex min-h-[64px] items-center gap-3 px-3 py-3", i < rows - 1 && "border-b border-border/50")}
              >
                <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const RECENT_KEY = "samaj_recent_searches";

/** Recent searches are only the user's own earlier queries, stored on this device. */
export function useRecentSearches() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setItems(parsed.filter((x) => typeof x === "string").slice(0, 6));
    } catch {
      setItems([]);
    }
  }, []);
  const add = useCallback((q: string) => {
    const t = q.trim();
    if (t.length < 2) return;
    setItems((prev) => {
      const next = [t, ...prev.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable: the in-memory list still works for this session */
      }
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      /* storage unavailable */
    }
  }, []);
  return { items, add, clear };
}

export function RecentSearches({
  items,
  onPick,
  onClear,
}: {
  items: string[];
  onPick: (q: string) => void;
  onClear: () => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="rise-in">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-base font-bold">Recent searches</h2>
        <button
          type="button"
          onClick={onClear}
          className="press tap-target inline-flex items-center rounded-lg px-2 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear
        </button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {items.map((q, i) => (
          <button
            key={q}
            type="button"
            onClick={() => onPick(q)}
            className={cn(
              "press flex min-h-[48px] w-full items-center gap-3 px-3 text-left active:bg-muted/60",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              i < items.length - 1 && "border-b border-border/50",
            )}
          >
            <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex-1 truncate text-[15px]">{q}</span>
            <SearchIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}

export function ClearButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Clear search"
      className="press absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <X className="h-5 w-5" />
    </button>
  );
}
