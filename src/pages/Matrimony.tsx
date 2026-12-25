import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MatrimonyInterestDialog } from "@/components/dialogs/MatrimonyInterestDialog";
import {
  ActiveFilterChips,
  AGE_MAX,
  AGE_MIN,
  BrowseFilterSheet,
  BrowseProfileCard,
  BrowseSkeleton,
  GRID_CLASS,
  LoadMoreRow,
  defaultFilters,
  type AppliedFilters,
  type FilterChip,
} from "@/components/matrimony/browse-parts";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import {
  matrimonyApi,
  type MatrimonyGender,
  type MatrimonyProfileCard,
  type Paginated,
} from "@/lib/api";

const PAGE_SIZE = 12;

function mapGenderToApi(g: AppliedFilters["gender"]): MatrimonyGender | undefined {
  if (g === "male") return "MALE";
  if (g === "female") return "FEMALE";
  return undefined;
}

type SearchCache = InfiniteData<Paginated<MatrimonyProfileCard>>;

function patchFavorite(data: SearchCache | undefined, id: string, favorited: boolean): SearchCache | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((p) => ({
      ...p,
      content: p.content.map((c) => (c.id === id ? { ...c, favorited } : c)),
    })),
  };
}

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  let cur = el?.parentElement ?? null;
  while (cur) {
    const oy = window.getComputedStyle(cur).overflowY;
    if (oy === "auto" || oy === "scroll") return cur;
    cur = cur.parentElement;
  }
  return null;
}

export default function Matrimony() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>(defaultFilters);
  const [draftFilters, setDraftFilters] = useState<AppliedFilters>(defaultFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [interestDialogOpen, setInterestDialogOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<MatrimonyProfileCard | null>(null);
  const [justSent, setJustSent] = useState<Set<string>>(() => new Set());
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchInput.trim()), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const openFilters = () => {
    setDraftFilters(appliedFilters);
    setFilterOpen(true);
  };

  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
    error: summaryErr,
    refetch: refetchSummary,
    isRefetching: summaryRefetching,
  } = useQuery({
    queryKey: ["matrimony-me"],
    queryFn: () => matrimonyApi.meSummary(),
  });

  const canBrowse = summary?.canBrowse === true;
  const activeProfiles = useMemo(
    () => summary?.profiles.filter((p) => p.status === "ACTIVE") ?? [],
    [summary?.profiles],
  );
  const defaultFromProfileId = activeProfiles[0]?.id ?? "";

  const infinite = useInfiniteQuery({
    queryKey: [
      "matrimony-search",
      appliedFilters.gender,
      appliedFilters.city,
      appliedFilters.ageRange[0],
      appliedFilters.ageRange[1],
      appliedFilters.profession,
      debouncedQ,
    ],
    queryFn: async ({ pageParam }) =>
      matrimonyApi.searchProfiles({
        page: pageParam as number,
        size: PAGE_SIZE,
        q: debouncedQ || undefined,
        gender: mapGenderToApi(appliedFilters.gender),
        city: appliedFilters.city.trim() || undefined,
        minAge: appliedFilters.ageRange[0],
        maxAge: appliedFilters.ageRange[1],
        profession: appliedFilters.profession.trim() || undefined,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      if (last.totalPages <= 0) return undefined;
      if (last.number < last.totalPages - 1) return last.number + 1;
      return undefined;
    },
    enabled: canBrowse,
    retry: 1,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  // Profiles I already showed interest in (pending or accepted) so the card can say so.
  const sentQuery = useQuery({
    queryKey: ["matrimony-interests", "sent"],
    queryFn: () => matrimonyApi.listInterestsSent({ page: 0, size: 100 }),
    enabled: canBrowse,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const sentIds = useMemo(() => {
    const ids = new Set<string>(justSent);
    for (const i of sentQuery.data?.content ?? []) {
      if (i.status === "PENDING" || i.status === "ACCEPTED") ids.add(i.toProfileId);
    }
    return ids;
  }, [sentQuery.data?.content, justSent]);

  const flatProfiles = useMemo(
    () => infinite.data?.pages.flatMap((p) => p.content) ?? [],
    [infinite.data?.pages],
  );
  const totalFromApi = infinite.data?.pages[0]?.totalElements;
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = infinite;

  const isDefaultSearch =
    !debouncedQ &&
    appliedFilters.gender === defaultFilters.gender &&
    !appliedFilters.city.trim() &&
    !appliedFilters.profession.trim() &&
    appliedFilters.ageRange[0] === defaultFilters.ageRange[0] &&
    appliedFilters.ageRange[1] === defaultFilters.ageRange[1];

  const onApplyFilters = () => {
    setAppliedFilters({ ...draftFilters });
    setFilterOpen(false);
  };
  const onResetDraft = () => setDraftFilters(defaultFilters);
  const clearAll = useCallback(() => {
    setAppliedFilters(defaultFilters);
    setDraftFilters(defaultFilters);
    setSearchInput("");
    setDebouncedQ("");
  }, []);

  // Chips for everything that narrows the list. The age range is always shown so
  // the default 21-40 window is never a hidden filter.
  const chips = useMemo<FilterChip[]>(() => {
    const out: FilterChip[] = [];
    const [lo, hi] = appliedFilters.ageRange;
    if (lo !== AGE_MIN || hi !== AGE_MAX) {
      out.push({
        key: "age",
        label: `Age ${lo}–${hi}`,
        onRemove: () => setAppliedFilters((f) => ({ ...f, ageRange: [AGE_MIN, AGE_MAX] })),
      });
    }
    if (appliedFilters.gender !== "all") {
      out.push({
        key: "gender",
        label: appliedFilters.gender === "female" ? "Bride" : "Groom",
        onRemove: () => setAppliedFilters((f) => ({ ...f, gender: "all" })),
      });
    }
    if (appliedFilters.city.trim()) {
      out.push({
        key: "city",
        label: appliedFilters.city.trim(),
        onRemove: () => setAppliedFilters((f) => ({ ...f, city: "" })),
      });
    }
    if (appliedFilters.profession.trim()) {
      out.push({
        key: "profession",
        label: appliedFilters.profession.trim(),
        onRemove: () => setAppliedFilters((f) => ({ ...f, profession: "" })),
      });
    }
    return out;
  }, [appliedFilters]);
  const filterCount = chips.filter((c) => c.key !== "age" || !isAgeDefault(appliedFilters)).length;

  const refreshAll = useCallback(async () => {
    await Promise.all([
      refetchSummary(),
      canBrowse ? infinite.refetch() : Promise.resolve(),
      canBrowse ? sentQuery.refetch() : Promise.resolve(),
    ]);
  }, [refetchSummary, canBrowse, infinite, sentQuery]);

  /* Favourite: flip immediately, roll back if the server refuses. */
  const favMutation = useMutation({
    mutationFn: (profileId: string) => matrimonyApi.toggleFavorite(profileId),
    onMutate: async (profileId: string) => {
      await queryClient.cancelQueries({ queryKey: ["matrimony-search"] });
      const snapshots = queryClient.getQueriesData<SearchCache>({ queryKey: ["matrimony-search"] });
      let next = true;
      for (const [, d] of snapshots) {
        const hit = d?.pages.flatMap((p) => p.content).find((c) => c.id === profileId);
        if (hit) {
          next = !hit.favorited;
          break;
        }
      }
      queryClient.setQueriesData<SearchCache>({ queryKey: ["matrimony-search"] }, (d) =>
        patchFavorite(d, profileId, next),
      );
      return { snapshots };
    },
    onError: (err, _id, ctx) => {
      for (const [key, data] of ctx?.snapshots ?? []) queryClient.setQueryData(key, data);
      toast({ title: "Could not update shortlist", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSuccess: (res, profileId) => {
      queryClient.setQueriesData<SearchCache>({ queryKey: ["matrimony-search"] }, (d) =>
        patchFavorite(d, profileId, res.favorited),
      );
      void queryClient.invalidateQueries({ queryKey: ["matrimony-favorites"] });
    },
  });

  const handleSendInterest = (card: MatrimonyProfileCard) => {
    if (!defaultFromProfileId) return;
    setSelectedCard(card);
    setInterestDialogOpen(true);
  };

  /* Infinite scroll: observe against the real scroll container. */
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !canBrowse || typeof IntersectionObserver === "undefined") return;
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
  }, [canBrowse, fetchNextPage, hasNextPage, isFetchingNextPage, infinite.isError, flatProfiles.length]);

  const wrap = (body: ReactNode) => (
    <MatrimonyLayout title="Browse">
      <PullToRefresh onRefresh={refreshAll} className="h-full">
        {body}
      </PullToRefresh>
    </MatrimonyLayout>
  );

  /* ——— Gate: loading / error / no active profile ——— */
  if (summaryLoading) {
    return wrap(
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-3 md:px-6">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="mt-3 h-4 w-32" />
        <div className="mt-4">
          <BrowseSkeleton />
        </div>
      </div>,
    );
  }

  if (summaryError) {
    return wrap(
      <div className="mx-auto max-w-xl px-4 py-6">
        <ErrorState error={summaryErr} onRetry={() => void refetchSummary()} retrying={summaryRefetching} />
      </div>,
    );
  }

  if (!canBrowse) {
    const drafts = summary?.profiles.filter((p) => p.status === "DRAFT") ?? [];
    const hasAny = (summary?.profiles.length ?? 0) > 0;
    return wrap(
      <div className="mx-auto max-w-xl space-y-4 px-4 pb-6 pt-4 md:px-6">
        <EmptyState
          icon="heart"
          title={hasAny ? "Activate your profile to browse" : "Create your matrimony profile"}
          description={
            hasAny
              ? "You can browse other profiles once your own matrimony profile is active. Finish setup, add photos, then activate."
              : "You can browse other profiles after your own matrimony profile is active. Create a profile, add photos, then activate."
          }
          action={{ label: "Create profile", onClick: () => navigate("/matrimony/profile/new") }}
        />
        {drafts.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-4 shadow-sm" aria-label="Draft profiles">
            <h2 className="text-base font-semibold">Finish your draft</h2>
            <ul className="mt-3 divide-y divide-border/60">
              {drafts.map((p) => (
                <li key={p.id} className="flex min-h-[56px] items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{p.displayName}</p>
                    <p className="text-sm text-muted-foreground">{p.completionPercent}% complete</p>
                  </div>
                  <Button size="sm" variant="outline" className="press min-h-11 shrink-0" asChild>
                    <Link to={`/matrimony/profile/${p.id}/edit`}>Continue</Link>
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>,
    );
  }

  /* ——— Browse ——— */
  const showList = flatProfiles.length > 0;
  const initialLoading = infinite.isLoading && !infinite.data;
  const resultText =
    totalFromApi != null ? `${totalFromApi} ${totalFromApi === 1 ? "profile" : "profiles"}` : null;

  return (
    <MatrimonyLayout title="Browse">
      <PullToRefresh onRefresh={refreshAll} className="h-full">
        {/* Sticky search + filter entry */}
        <div className="sticky top-0 z-20 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  aria-label="Search profiles by name"
                  placeholder="Search by name"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchInput("")}
                    className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={openFilters}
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

            <ActiveFilterChips chips={chips} onClearAll={!isDefaultSearch ? clearAll : undefined} />

            {resultText && !initialLoading && !infinite.isError && (
              <p className="mt-2 text-sm text-muted-foreground" role="status" aria-live="polite">
                {resultText}
                {infinite.isFetching && !isFetchingNextPage && (
                  <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" aria-label="Refreshing" />
                )}
              </p>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 pb-6 pt-4 md:px-6">
          {initialLoading ? (
            <BrowseSkeleton />
          ) : infinite.isError && !infinite.data ? (
            <ErrorState
              error={infinite.error}
              onRetry={() => void infinite.refetch()}
              retrying={infinite.isRefetching}
            />
          ) : !showList ? (
            isDefaultSearch ? (
              <EmptyState
                icon="heart"
                title="No profiles to show yet"
                description="When other members activate their matrimony profile, they will appear here."
              />
            ) : (
              <EmptyState
                icon="search"
                title="No profiles match"
                description="Try a different name or loosen the filters."
                action={{ label: "Clear filters", onClick: clearAll }}
              />
            )
          ) : (
            <>
              <div className={GRID_CLASS}>
                {flatProfiles.map((profile, i) => (
                  <BrowseProfileCard
                    key={profile.id}
                    profile={profile}
                    index={i}
                    interestSent={sentIds.has(profile.id)}
                    canSendInterest={!!defaultFromProfileId}
                    onSendInterest={handleSendInterest}
                    onToggleFavorite={(p) => favMutation.mutate(p.id)}
                  />
                ))}
              </div>

              {infinite.isError && (
                <div className="mt-4">
                  <ErrorState
                    compact
                    error={infinite.error}
                    onRetry={() => void fetchNextPage()}
                    retrying={isFetchingNextPage}
                  />
                </div>
              )}

              <div ref={loadMoreRef}>
                <LoadMoreRow loading={isFetchingNextPage} />
              </div>
              {!hasNextPage && !infinite.isError && (
                <p className="pb-2 text-center text-xs text-muted-foreground">You have seen all profiles</p>
              )}
            </>
          )}
        </div>
      </PullToRefresh>

      <BrowseFilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        draft={draftFilters}
        setDraft={setDraftFilters}
        onApply={onApplyFilters}
        onReset={onResetDraft}
      />

      <MatrimonyInterestDialog
        open={interestDialogOpen}
        onOpenChange={setInterestDialogOpen}
        fromProfileId={defaultFromProfileId}
        toProfileId={selectedCard?.id}
        alreadySent={selectedCard ? sentIds.has(selectedCard.id) : false}
        profile={
          selectedCard
            ? {
                name: selectedCard.displayName,
                avatar: selectedCard.primaryPhotoUrl ?? undefined,
                age: selectedCard.age,
                profession: selectedCard.profession ?? "",
                city: selectedCard.city ?? "",
              }
            : undefined
        }
        onSuccess={() => {
          if (selectedCard) setJustSent((s) => new Set(s).add(selectedCard.id));
          void queryClient.invalidateQueries({ queryKey: ["matrimony-search"] });
        }}
      />
    </MatrimonyLayout>
  );
}

function isAgeDefault(f: AppliedFilters): boolean {
  return f.ageRange[0] === defaultFilters.ageRange[0] && f.ageRange[1] === defaultFilters.ageRange[1];
}
