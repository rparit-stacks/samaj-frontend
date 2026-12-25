import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Lightbulb, Loader2, Plus, Search, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { suggestionsApi, type SuggestionDto, type SuggestionStatus } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SuggestionFormDialog } from "@/components/suggestions/SuggestionFormDialog";
import {
  STATUS_FILTERS, SUGGESTION_CATEGORIES, SuggestionListSkeleton, formatSuggestionDate, suggestionStatusUi,
} from "@/components/suggestions/suggestionUi";

const PAGE_SIZE = 20;

export default function Suggestions() {
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SuggestionStatus | "ALL">("ALL");

  const listQuery = useInfiniteQuery({
    queryKey: ["suggestions", "me", search.trim() || undefined, status],
    queryFn: ({ pageParam }) =>
      suggestionsApi.listMine({ page: pageParam as number, size: PAGE_SIZE, q: search.trim() || undefined, status }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const next = lastPage.number + 1;
      return next < lastPage.totalPages ? next : undefined;
    },
  });

  const suggestions = useMemo(() => (listQuery.data?.pages ?? []).flatMap((p) => p.content), [listQuery.data]);
  const filtering = !!search.trim() || status !== "ALL";

  return (
    <AppLayout
      title="Suggestions"
      pullToRefresh={async () => {
        await listQuery.refetch();
      }}
    >
      <div className="mx-auto w-full max-w-3xl space-y-5 p-4 md:p-6">
        <section className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-card">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary/20 text-secondary-foreground">
            <Lightbulb className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold leading-tight">Your suggestions</h1>
            <p className="text-sm text-muted-foreground">Ideas you shared with the committee and their status.</p>
          </div>
          <Button onClick={() => setFormOpen(true)} className="press shrink-0 gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </Button>
        </section>

        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your suggestions"
              aria-label="Search your suggestions"
              className="px-10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div role="radiogroup" aria-label="Filter by status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {STATUS_FILTERS.map((f) => {
              const active = status === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setStatus(f.id)}
                  className={cn(
                    "press min-h-[44px] shrink-0 select-none rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground",
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {listQuery.isLoading ? (
          <SuggestionListSkeleton />
        ) : listQuery.isError ? (
          <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
        ) : suggestions.length === 0 ? (
          <EmptyState
            icon="message"
            title={filtering ? "No matching suggestions" : "No suggestions yet"}
            description={
              filtering ? "Try a different search or status filter." : "Have an idea for the community? Share it with us."
            }
            action={
              filtering
                ? { label: "Clear filters", onClick: () => { setSearch(""); setStatus("ALL"); } }
                : { label: "Add suggestion", onClick: () => setFormOpen(true) }
            }
          />
        ) : (
          <div className="space-y-3">
            {suggestions.map((s: SuggestionDto, i) => {
              const conf = suggestionStatusUi(s.status);
              const StatusIcon = conf.icon;
              const categoryLabel = SUGGESTION_CATEGORIES.find((c) => c.id === s.category)?.label ?? s.category;
              const created = formatSuggestionDate(s.createdAt);
              const updated = formatSuggestionDate(s.updatedAt);
              return (
                <article
                  key={s.id}
                  className="rise-in rounded-2xl border border-border/70 bg-card p-4 shadow-card"
                  style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 flex-1 text-base font-semibold leading-snug line-clamp-2">{s.title}</h2>
                    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", conf.tone)}>
                      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      {conf.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">{categoryLabel}</p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/80 line-clamp-3">{s.description}</p>
                  {s.response && (
                    <div className="mt-3 rounded-xl border-l-4 border-primary bg-muted/60 p-3">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {s.status === "REJECTED" ? "Reason from committee" : "Response from committee"}
                      </p>
                      <p className="mt-1 text-sm">{s.response}</p>
                    </div>
                  )}
                  {(created || updated) && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      {created && <>Submitted {created}</>}
                      {updated && updated !== created && <> · Updated {updated}</>}
                    </p>
                  )}
                </article>
              );
            })}

            {listQuery.isFetchNextPageError && (
              <p role="alert" className="text-center text-sm text-destructive">Could not load more. Try again.</p>
            )}
            {listQuery.hasNextPage && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="outline"
                  onClick={() => listQuery.fetchNextPage()}
                  disabled={listQuery.isFetchingNextPage}
                  className="press min-w-[180px] gap-2"
                >
                  {listQuery.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
                  {listQuery.isFetchingNextPage ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <SuggestionFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </AppLayout>
  );
}
