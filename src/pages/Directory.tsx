import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyDirectory, EmptyState } from "@/components/ui/empty-state";
import { Search, LayoutGrid, List, Settings, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DirectoryGridCard,
  DirectoryListRow,
  DirectorySkeleton,
  type DirectoryViewMode,
} from "@/components/directory/directory-parts";
import { directoryApi, type DirectoryProfileSummary } from "@/lib/api";

/** Members are rendered in pages so very large directories stay smooth. */
const PAGE_SIZE = 24;
const MAX_CITY_CHIPS = 12;

export default function Directory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [city, setCity] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<DirectoryViewMode>("list");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["directory", "members"],
    queryFn: () => directoryApi.list(),
  });
  const members = useMemo<DirectoryProfileSummary[]>(() => data ?? [], [data]);

  // City chips come only from the cities members actually have.
  const cities = useMemo(() => {
    const counts = new Map<string, { label: string; n: number }>();
    for (const m of members) {
      const label = (m.city ?? "").trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const cur = counts.get(key);
      counts.set(key, { label: cur?.label ?? label, n: (cur?.n ?? 0) + 1 });
    }
    return [...counts.entries()]
      .sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label))
      .slice(0, MAX_CITY_CHIPS)
      .map(([key, v]) => ({ key, label: v.label }));
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    let list = members;
    if (city) list = list.filter((m) => (m.city ?? "").trim().toLowerCase() === city);
    if (!q) return list;
    // Every whitespace-separated term must match somewhere, so "ram jaipur"
    // finds Ram in Jaipur rather than everyone named Ram or living in Jaipur.
    const terms = q.split(/\s+/);
    return list.filter((m) => {
      const haystack = [m.fullName ?? "", m.city ?? "", ...m.actions.map((a) => a.value ?? "")]
        .join(" ")
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }, [members, searchQuery, city]);

  // Restart paging whenever the result set changes.
  useEffect(() => setVisibleCount(PAGE_SIZE), [searchQuery, city, viewMode]);

  const shown = filteredMembers.slice(0, visibleCount);
  const hasMore = visibleCount < filteredMembers.length;

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMore = useCallback(() => setVisibleCount((c) => c + PAGE_SIZE), []);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadMore, shown.length]);

  const clearFilters = () => {
    setSearchQuery("");
    setCity(null);
  };
  const filtering = !!searchQuery.trim() || !!city;

  return (
    <AppLayout
      title="Directory"
      pullToRefresh={async () => {
        await refetch();
      }}
      headerActions={
        <Button asChild variant="ghost" size="icon" className="press h-11 w-11" aria-label="My directory settings">
          <Link to="/directory/settings">
            <Settings className="h-5 w-5" />
          </Link>
        </Button>
      }
    >
      {/* Sticky search + filters */}
      <div className="sticky top-0 z-20 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              aria-label="Search members"
              placeholder="Search by name or city"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div role="radiogroup" aria-label="Layout" className="flex shrink-0 gap-1 rounded-xl border border-border bg-card p-1">
            {(
              [
                { mode: "list", label: "List view", Icon: List },
                { mode: "grid", label: "Grid view", Icon: LayoutGrid },
              ] as const
            ).map(({ mode, label, Icon }) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={viewMode === mode}
                aria-label={label}
                onClick={() => setViewMode(mode)}
                className={cn(
                  "press flex h-10 w-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  viewMode === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground active:bg-muted",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            ))}
          </div>
        </div>

        {cities.length > 1 && (
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:-mx-6 md:px-6" role="group" aria-label="Filter by city">
            {cities.map((c) => {
              const active = city === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCity(active ? null : c.key)}
                  className={cn(
                    "press inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground active:bg-muted",
                  )}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        )}

        {!isLoading && !isError && (
          <p className="mt-2 text-sm text-muted-foreground" role="status" aria-live="polite">
            {filtering
              ? `${filteredMembers.length} of ${members.length} members`
              : `${members.length} ${members.length === 1 ? "member" : "members"}`}
            {isRefetching && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" aria-label="Refreshing" />}
          </p>
        )}
      </div>

      <div className="px-4 pb-6 pt-4 md:px-6">
        {isLoading ? (
          <DirectorySkeleton mode={viewMode} />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : members.length === 0 ? (
          <EmptyState
            icon="users"
            title="No members in the directory yet"
            description="Members who choose to be listed will appear here."
          />
        ) : filteredMembers.length === 0 ? (
          <EmptyDirectory onClear={clearFilters} />
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((m, i) => (
              <DirectoryGridCard key={m.userId} member={m} index={i} />
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {shown.map((m, i) => (
              <DirectoryListRow key={m.userId} member={m} index={i} last={i === shown.length - 1} />
            ))}
          </div>
        )}

        {hasMore && (
          <div ref={sentinelRef} className="flex justify-center py-6">
            <Button variant="outline" className="press min-h-11" onClick={loadMore}>
              Show more members
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
