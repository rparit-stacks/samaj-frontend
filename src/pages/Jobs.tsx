import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Briefcase, FileText, Loader2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { jobApi } from "@/lib/api";
import { jobTypeLabel } from "@/lib/jobConstants";
import {
  ActiveFilterChips,
  BrowseJobCard,
  BrowseJobSkeleton,
  JobFilterSheet,
  LoadMoreRow,
  QuickTypeRow,
  defaultJobFilters,
  type JobFilterChip,
  type JobFilters,
} from "@/components/jobs/browse-parts";

const PAGE_SIZE = 15;

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  let cur = el?.parentElement ?? null;
  while (cur) {
    const oy = window.getComputedStyle(cur).overflowY;
    if (oy === "auto" || oy === "scroll") return cur;
    cur = cur.parentElement;
  }
  return null;
}

export default function Jobs() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<JobFilters>(defaultJobFilters);
  const [draft, setDraft] = useState<JobFilters>(defaultJobFilters);
  const [sheetOpen, setSheetOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const infinite = useInfiniteQuery({
    queryKey: ["jobs", "list", filters.jobType, filters.category],
    queryFn: ({ pageParam }) =>
      jobApi.list({
        category: filters.category || undefined,
        jobType: filters.jobType || undefined,
        page: pageParam as number,
        size: PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.number < last.totalPages - 1 ? last.number + 1 : undefined),
    refetchOnWindowFocus: false,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = infinite;

  const all = useMemo(() => infinite.data?.pages.flatMap((p) => p.content) ?? [], [infinite.data?.pages]);
  const q = search.trim().toLowerCase();
  const jobs = useMemo(
    () =>
      !q
        ? all
        : all.filter(
            (j) =>
              j.title?.toLowerCase().includes(q) ||
              j.company?.toLowerCase().includes(q) ||
              j.location?.toLowerCase().includes(q) ||
              j.category?.toLowerCase().includes(q),
          ),
    [all, q],
  );
  const total = infinite.data?.pages[0]?.totalElements;

  const setType = (jobType: string) => setFilters((f) => ({ ...f, jobType }));
  const filterCount = (filters.jobType ? 1 : 0) + (filters.category ? 1 : 0);
  const hasQuery = !!q || filterCount > 0;

  const chips = useMemo<JobFilterChip[]>(() => {
    const out: JobFilterChip[] = [];
    if (filters.jobType) {
      out.push({ key: "type", label: jobTypeLabel(filters.jobType), onRemove: () => setFilters((f) => ({ ...f, jobType: "" })) });
    }
    if (filters.category) {
      out.push({ key: "category", label: filters.category, onRemove: () => setFilters((f) => ({ ...f, category: "" })) });
    }
    return out;
  }, [filters]);

  const clearAll = useCallback(() => {
    setFilters(defaultJobFilters);
    setDraft(defaultJobFilters);
    setSearch("");
  }, []);

  const refresh = useCallback(async () => {
    await infinite.refetch();
  }, [infinite]);

  // Infinite scroll against the real scroll container.
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage && !infinite.isError) {
          void fetchNextPage();
        }
      },
      { root: scrollParent(el), rootMargin: "320px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, infinite.isError, jobs.length]);

  const initialLoading = infinite.isLoading && !infinite.data;
  const countText =
    total == null
      ? null
      : q
        ? `${jobs.length} ${jobs.length === 1 ? "match" : "matches"}${hasNextPage ? " so far" : ""}`
        : `${total} ${total === 1 ? "job" : "jobs"}`;

  return (
    <AppLayout title="Jobs" pullToRefresh={refresh}>
      {/* Sticky search + filters */}
      <div className="sticky top-0 z-20 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                aria-label="Search jobs"
                placeholder="Search title, company or city"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(filters);
                setSheetOpen(true);
              }}
              aria-label={filterCount > 0 ? `Filters, ${filterCount} active` : "Filters"}
              className="press relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10 md:w-auto md:gap-2 md:px-4"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
              <span className="hidden text-sm font-medium md:inline">Filters</span>
              {filterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                  {filterCount}
                </span>
              )}
            </button>
          </div>

          <QuickTypeRow value={filters.jobType} onChange={setType} />
          <ActiveFilterChips chips={chips.filter((c) => c.key === "category")} />

          {countText && !initialLoading && !infinite.isError && (
            <p className="mt-2 text-sm text-muted-foreground" role="status" aria-live="polite">
              {countText}
              {infinite.isFetching && !isFetchingNextPage && (
                <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" aria-label="Refreshing" />
              )}
              {hasQuery && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="press ml-3 inline-flex min-h-8 items-center font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Clear all
                </button>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 pb-6 pt-4 md:px-6">
        {/* Primary and secondary actions */}
        <div className="mb-4 flex items-center gap-3">
          <Button asChild className="press min-h-11 flex-1 gap-2 sm:flex-none">
            <Link to="/jobs/submit">
              <Plus className="h-4 w-4" aria-hidden /> Post a job
            </Link>
          </Button>
          <Button asChild variant="outline" className="press min-h-11 flex-1 gap-2 sm:flex-none">
            <Link to="/jobs/my">
              <FileText className="h-4 w-4" aria-hidden /> My jobs
            </Link>
          </Button>
        </div>

        {initialLoading ? (
          <BrowseJobSkeleton />
        ) : infinite.isError && !infinite.data ? (
          <ErrorState error={infinite.error} onRetry={() => void infinite.refetch()} retrying={infinite.isRefetching} />
        ) : jobs.length === 0 ? (
          hasQuery ? (
            <EmptyState
              icon="search"
              title="No jobs match"
              description="Try a different search or loosen the filters."
              action={{ label: "Clear filters", onClick: clearAll }}
            />
          ) : (
            <EmptyState
              icon={<Briefcase className="h-8 w-8 text-primary" />}
              title="No jobs listed yet"
              description="Community job listings will show up here. Know of an opening? Share it with the community."
              action={{ label: "Post a job", onClick: () => navigate("/jobs/submit") }}
            />
          )
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {jobs.map((j, i) => (
                <BrowseJobCard key={j.id} job={j} index={i} />
              ))}
            </div>

            {infinite.isError && (
              <div className="mt-4">
                <ErrorState compact error={infinite.error} onRetry={() => void fetchNextPage()} retrying={isFetchingNextPage} />
              </div>
            )}

            <div ref={loadMoreRef}>
              <LoadMoreRow loading={isFetchingNextPage} />
            </div>
            {!hasNextPage && !infinite.isError && (
              <p className="pb-2 text-center text-xs text-muted-foreground">You have seen all jobs</p>
            )}
          </>
        )}
      </div>

      <JobFilterSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        draft={draft}
        setDraft={setDraft}
        onApply={() => {
          setFilters(draft);
          setSheetOpen(false);
        }}
        onReset={() => setDraft(defaultJobFilters)}
      />
    </AppLayout>
  );
}
