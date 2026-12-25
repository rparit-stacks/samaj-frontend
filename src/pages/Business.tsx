import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { businessApi, type BusinessSummaryDto } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Briefcase, Plus, Search, X, Loader2, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BUSINESS_CATEGORIES, BusinessCard, BusinessListSkeleton,
} from "@/components/business/business-parts";

const PAGE_SIZE = 15;

export default function Business() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const {
    data, isLoading, isError, error, refetch, isRefetching,
    fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError,
  } = useInfiniteQuery({
    queryKey: ["business", "list", category],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => businessApi.list({ category: category || undefined, page: pageParam, size: PAGE_SIZE }),
    getNextPageParam: (last) => (last.last || last.number + 1 >= last.totalPages ? undefined : last.number + 1),
  });

  const all = useMemo<BusinessSummaryDto[]>(() => data?.pages.flatMap((p) => p.content) ?? [], [data]);
  const total = data?.pages[0]?.totalElements ?? 0;

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return all;
    const terms = q.split(/\s+/);
    return all.filter((b) => {
      const hay = [b.name, b.category, b.city].filter(Boolean).join(" ").toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [all, search]);

  const clearFilters = () => { setSearch(""); setCategory(""); };

  return (
    <AppLayout
      title="Business"
      pullToRefresh={async () => { await refetch(); }}
    >
      {/* Sticky search + category chips */}
      <div className="sticky top-0 z-20 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            aria-label="Search businesses"
            placeholder="Search by name, category or city"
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
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:-mx-6 md:px-6" role="group" aria-label="Filter by category">
          {[{ label: "All", value: "" }, ...BUSINESS_CATEGORIES.map((c) => ({ label: c, value: c }))].map((c) => {
            const active = category === c.value;
            return (
              <button
                key={c.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(c.value)}
                className={cn(
                  "press inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground active:bg-muted",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        {!isLoading && !isError && (
          <p className="mt-2 text-sm text-muted-foreground" role="status" aria-live="polite">
            {search.trim()
              ? `${filtered.length} match${filtered.length === 1 ? "" : "es"} among ${all.length} loaded`
              : `${total} ${total === 1 ? "business" : "businesses"}${category ? ` in ${category}` : ""}`}
            {isRefetching && !isFetchingNextPage && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" aria-label="Refreshing" />}
          </p>
        )}
      </div>

      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-6 pt-4 md:max-w-4xl md:px-6">
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline" className="press min-h-12 gap-2 rounded-2xl">
            <Link to="/business/my"><Store className="h-[18px] w-[18px]" /> My listings</Link>
          </Button>
          <Button asChild className="press min-h-12 gap-2 rounded-2xl">
            <Link to="/business/create"><Plus className="h-[18px] w-[18px]" /> Add your business</Link>
          </Button>
        </div>

        {isLoading ? (
          <BusinessListSkeleton />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : all.length === 0 ? (
          category ? (
            <EmptyState
              icon={<Briefcase className="h-8 w-8 text-primary" />}
              title={`No ${category} businesses yet`}
              description="Try another category, or list yours so the community can find you."
              action={{ label: "Show all categories", onClick: () => setCategory("") }}
            />
          ) : (
            <EmptyState
              icon={<Briefcase className="h-8 w-8 text-primary" />}
              title="No businesses listed yet"
              description="Be the first to put your business in front of the community."
              action={{ label: "Add your business", onClick: () => { navigate("/business/create"); } }}
            />
          )
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="search"
            title="No businesses match"
            description={hasNextPage ? "Nothing in the loaded results matches. Load more or clear the search." : "Try a different name, category or city."}
            action={{ label: "Clear search and filters", onClick: clearFilters }}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((b, i) => <BusinessCard key={b.id} b={b} index={i} />)}
          </div>
        )}

        {isFetchNextPageError && (
          <ErrorState compact error={error} onRetry={() => void fetchNextPage()} retrying={isFetchingNextPage} />
        )}
        {hasNextPage && !isFetchNextPageError && (
          <div className="flex justify-center py-2">
            <Button variant="outline" className="press min-h-11 gap-2" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
              {isFetchingNextPage ? "Loading" : "Show more businesses"}
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
