import { Fragment, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { CalendarRange, Loader2, Search, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { samajHistoryApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import {
  HistoryListSkeleton,
  HistoryTimelineItem,
  YearMarker,
  historyYear,
  typeLabel,
} from "@/components/history/history-parts";

const TYPE_PRESETS = [
  "FOUNDING",
  "MILESTONE",
  "ELECTION",
  "EVENT",
  "AWARD",
  "RENOVATION",
  "CULTURAL",
  "SOCIAL",
  "OTHER",
];

const ALL_TYPES = "__all__";
const PAGE_SIZE = 15;

export default function SamajHistory() {
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES);
  const [q, setQ] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [datesOpen, setDatesOpen] = useState(false);
  const debouncedQ = useDebouncedValue(q.trim(), 350);

  const listQuery = useInfiniteQuery({
    queryKey: ["samaj-history", typeFilter, debouncedQ, fromDate, toDate],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      samajHistoryApi.list({
        page: pageParam,
        size: PAGE_SIZE,
        type: typeFilter === ALL_TYPES ? undefined : typeFilter,
        q: debouncedQ || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
    getNextPageParam: (last) => (last.number + 1 < last.totalPages ? last.number + 1 : undefined),
  });

  const items = useMemo(() => (listQuery.data?.pages ?? []).flatMap((p) => p.content), [listQuery.data]);
  const filtered = typeFilter !== ALL_TYPES || Boolean(debouncedQ) || Boolean(fromDate) || Boolean(toDate);
  const clearFilters = () => {
    setTypeFilter(ALL_TYPES);
    setQ("");
    setFromDate("");
    setToDate("");
  };

  const chips = [{ id: ALL_TYPES, label: "All" }, ...TYPE_PRESETS.map((t) => ({ id: t, label: typeLabel(t) }))];
  const dateCount = (fromDate ? 1 : 0) + (toDate ? 1 : 0);

  return (
    <AppLayout title="Samaj History" pullToRefresh={async () => { await listQuery.refetch(); }}>
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">
          Milestones, events and moments documented by your administrators.
        </p>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              enterKeyHint="search"
              aria-label="Search history"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, place or description"
              className="pl-12 pr-12"
            />
            {q && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="press absolute right-1 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full"
                onClick={() => setQ("")}
                aria-label="Clear search"
              >
                <X className="h-5 w-5" />
              </Button>
            )}
          </div>
          <Button
            type="button"
            variant={datesOpen || dateCount ? "secondary" : "outline"}
            className="press relative h-12 w-12 shrink-0 p-0 md:h-10 md:w-10"
            aria-label="Filter by date"
            aria-expanded={datesOpen}
            onClick={() => setDatesOpen((o) => !o)}
          >
            <CalendarRange className="h-5 w-5" />
            {dateCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                {dateCount}
              </span>
            )}
          </Button>
        </div>

        {datesOpen && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-card p-4 rise-in">
            <div className="space-y-2">
              <Label htmlFor="history-from">From</Label>
              <Input id="history-from" type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="history-to">To</Label>
              <Input id="history-to" type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} />
            </div>
          </div>
        )}

        <div
          role="group"
          aria-label="Filter by type"
          className="-mx-4 flex snap-x snap-proximity gap-2 overflow-x-auto px-4 py-1 scrollbar-hide md:mx-0 md:px-0"
        >
          {chips.map((c) => {
            const active = typeFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTypeFilter(c.id)}
                className={cn(
                  "press h-11 shrink-0 snap-start select-none rounded-full border px-5 text-sm font-semibold transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-card text-foreground active:bg-muted",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {listQuery.isLoading ? (
          <HistoryListSkeleton />
        ) : listQuery.isError && items.length === 0 ? (
          <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="search"
            title={filtered ? "No entries match your filters" : "No history recorded yet"}
            description={
              filtered
                ? "Try a different search or clear the filters."
                : "Entries added by administrators will appear here."
            }
            action={filtered ? { label: "Clear filters", onClick: clearFilters } : undefined}
          />
        ) : (
          <>
            <ol className="ml-[6px] space-y-4 border-l-2 border-border/70" aria-live="polite">
              {items.map((h, i) => {
                const year = historyYear(h.date);
                const showYear = year && (i === 0 || historyYear(items[i - 1].date) !== year);
                return (
                  <Fragment key={h.id}>
                    {showYear && <YearMarker year={year} />}
                    <HistoryTimelineItem h={h} index={i} />
                  </Fragment>
                );
              })}
            </ol>

            {listQuery.isFetchNextPageError && (
              <ErrorState
                compact
                error={listQuery.error}
                onRetry={() => listQuery.fetchNextPage()}
                retrying={listQuery.isFetchingNextPage}
              />
            )}

            {listQuery.hasNextPage ? (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="press min-h-12 px-8"
                  disabled={listQuery.isFetchingNextPage}
                  onClick={() => listQuery.fetchNextPage()}
                >
                  {listQuery.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
                  {listQuery.isFetchingNextPage ? "Loading" : "Load more"}
                </Button>
              </div>
            ) : (
              <p className="pt-2 text-center text-xs text-muted-foreground">You have reached the end</p>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
