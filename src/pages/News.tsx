import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { NewsCard } from "@/components/ui/news-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyNews, EmptySearch } from "@/components/ui/empty-state";
import {
  FeaturedNewsCard,
  NewsCategoryChips,
  NewsChipsSkeleton,
  NewsListSkeleton,
  formatNewsDate,
  isRecentNews,
  type NewsChip,
} from "@/components/news/news-parts";
import { newsApi, type NewsCategory, type NewsItem } from "@/lib/api";

const PAGE_SIZE = 12;

export default function News() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | "all">("all");

  const categoriesQuery = useQuery({
    queryKey: ["news", "categories"],
    queryFn: () => newsApi.getCategories(),
  });

  const listQuery = useInfiniteQuery({
    queryKey: ["news", "list", selectedCategory],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      newsApi.list({
        page: pageParam,
        size: PAGE_SIZE,
        categoryId: selectedCategory === "all" ? undefined : selectedCategory,
      }),
    getNextPageParam: (last) => (last.number + 1 < last.totalPages ? last.number + 1 : undefined),
  });

  const chips: NewsChip[] = [
    { id: "all", label: "All" },
    ...(categoriesQuery.data ?? []).map((c: NewsCategory) => ({ id: c.id, label: c.name })),
  ];

  const q = searchQuery.trim().toLowerCase();
  const allItems: NewsItem[] = useMemo(
    () => (listQuery.data?.pages ?? []).flatMap((p) => p.content),
    [listQuery.data],
  );
  const items = useMemo(
    () =>
      q
        ? allItems.filter(
            (n) => (n.title ?? "").toLowerCase().includes(q) || (n.summary ?? "").toLowerCase().includes(q),
          )
        : allItems,
    [allItems, q],
  );

  const featured = items.find((n) => n.pinned);
  const rest = featured ? items.filter((n) => n.id !== featured.id) : items;
  const filtered = Boolean(q) || selectedCategory !== "all";
  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
  };

  const refreshAll = async () => {
    await Promise.all([listQuery.refetch(), categoriesQuery.refetch()]);
  };

  return (
    <AppLayout title="News" pullToRefresh={refreshAll}>
      <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            enterKeyHint="search"
            aria-label="Search news"
            placeholder="Search news"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 pr-12"
          />
          {searchQuery && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="press absolute right-1 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>

        {categoriesQuery.isLoading ? (
          <NewsChipsSkeleton />
        ) : categoriesQuery.isError ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
            <span className="text-muted-foreground">Categories could not be loaded.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="press min-h-11"
              disabled={categoriesQuery.isRefetching}
              onClick={() => categoriesQuery.refetch()}
            >
              {categoriesQuery.isRefetching && <Loader2 className="h-4 w-4 animate-spin" />}
              Retry
            </Button>
          </div>
        ) : chips.length > 1 ? (
          <NewsCategoryChips chips={chips} selected={selectedCategory} onSelect={setSelectedCategory} />
        ) : null}

        {listQuery.isLoading ? (
          <NewsListSkeleton />
        ) : listQuery.isError ? (
          <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
        ) : items.length === 0 ? (
          filtered ? (
            <EmptySearch onClear={clearFilters} />
          ) : (
            <EmptyNews />
          )
        ) : (
          <div className="space-y-4" aria-live="polite">
            {featured && <FeaturedNewsCard item={featured} />}

            {rest.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {rest.map((n, i) => (
                  <div key={n.id} className={i < 8 ? "rise-in" : undefined} style={{ "--i": i } as React.CSSProperties}>
                    <NewsCard
                      id={String(n.id)}
                      title={n.title}
                      summary={n.summary}
                      category={n.categoryName}
                      date={formatNewsDate(n.publishedAt)}
                      image={n.imageUrl ?? undefined}
                      isPinned={n.pinned}
                      isNew={isRecentNews(n.publishedAt)}
                    />
                  </div>
                ))}
              </div>
            )}

            {listQuery.isFetchNextPageError && (
              <ErrorState
                compact
                error={listQuery.error}
                onRetry={() => listQuery.fetchNextPage()}
                retrying={listQuery.isFetchingNextPage}
              />
            )}

            {listQuery.hasNextPage ? (
              <div className="flex flex-col items-center gap-2 pt-2">
                {q && (
                  <p className="text-xs text-muted-foreground">Search covers the articles loaded so far.</p>
                )}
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
          </div>
        )}
      </div>
    </AppLayout>
  );
}
