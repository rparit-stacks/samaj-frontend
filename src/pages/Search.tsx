import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CategorySection,
  ClearButton,
  RecentSearches,
  SearchResultsSkeleton,
  useRecentSearches,
} from "@/components/search/search-parts";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  Search as SearchIcon,
  Newspaper,
  Calendar,
  GraduationCap,
  Heart,
  AlertTriangle,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  searchApi,
  isSearchServiceType,
  type SearchCategoryResponse,
  type SearchServiceType,
} from "@/lib/api";

const serviceConfig: Record<
  SearchServiceType,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  USERS: { label: "People", icon: UserRound, tone: "bg-accent/10 text-accent" },
  NEWS: { label: "News", icon: Newspaper, tone: "bg-success/10 text-success" },
  EVENTS: { label: "Events", icon: Calendar, tone: "bg-secondary/20 text-secondary-foreground" },
  EXAMS: { label: "Exams", icon: GraduationCap, tone: "bg-primary/10 text-primary" },
  MATRIMONY: { label: "Matrimony", icon: Heart, tone: "bg-primary/10 text-primary" },
  EMERGENCIES: { label: "SOS", icon: AlertTriangle, tone: "bg-emergency/10 text-emergency" },
};

const allServices: SearchServiceType[] = ["USERS", "NEWS", "EVENTS", "EXAMS", "MATRIMONY", "EMERGENCIES"];

const searchFallbackUi = {
  label: "Results",
  icon: SearchIcon,
  tone: "bg-muted text-muted-foreground",
} as const;

function normalizeQ(q: string | null) {
  return (q ?? "").trim();
}

export default function Search() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialQ = normalizeQ(searchParams.get("q"));
  const initialServiceParam = (searchParams.get("service") ?? "").toUpperCase();
  const initialService: SearchServiceType | "ALL" = allServices.includes(initialServiceParam as SearchServiceType)
    ? (initialServiceParam as SearchServiceType)
    : "ALL";

  const [qInput, setQInput] = useState(initialQ);
  const [service, setService] = useState<SearchServiceType | "ALL">(initialService);
  const inputRef = useRef<HTMLInputElement>(null);
  const recent = useRecentSearches();

  // Sync from URL, but never overwrite what the user is still typing.
  useEffect(() => {
    setQInput((cur) => (cur.trim() === initialQ ? cur : initialQ));
    setService(initialService);
  }, [initialQ, initialService]);

  const go = useCallback(
    (q: string, svc: SearchServiceType | "ALL", replace = false) => {
      const t = q.trim();
      if (!t) {
        navigate("/search", { replace });
        return;
      }
      const serviceQs = svc !== "ALL" ? `&service=${encodeURIComponent(svc)}` : "";
      navigate(`/search?q=${encodeURIComponent(t)}${serviceQs}`, { replace });
    },
    [navigate],
  );

  // Debounced search-as-you-type (URL stays the source of truth).
  const debounced = useDebouncedValue(qInput.trim(), 400);
  useEffect(() => {
    if (debounced !== initialQ && (debounced.length >= 2 || debounced.length === 0)) {
      go(debounced, service, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const queryEnabled = initialQ.length > 0;

  const combinedQuery = useQuery({
    queryKey: ["globalSearch", initialQ, service],
    queryFn: () => searchApi.searchAll({ q: initialQ, page: 0, size: 30 }),
    enabled: queryEnabled && service === "ALL",
  });

  const singleQuery = useQuery({
    queryKey: ["globalSearch", initialQ, service, "single"],
    queryFn: () => searchApi.searchByService(service as SearchServiceType, { q: initialQ, page: 0, size: 30 }),
    enabled: queryEnabled && service !== "ALL",
  });

  const active = service === "ALL" ? combinedQuery : singleQuery;

  const categories: SearchCategoryResponse[] = useMemo(() => {
    if (!queryEnabled) return [];
    if (service === "ALL") return combinedQuery.data?.categories ?? [];
    return singleQuery.data ? [singleQuery.data] : [];
  }, [combinedQuery.data, queryEnabled, service, singleQuery.data]);

  const isLoading = queryEnabled && active.isLoading;
  const isError = queryEnabled && active.isError;
  const totalResults = useMemo(() => categories.reduce((acc, c) => acc + c.results.length, 0), [categories]);

  // Remember a query only once it really returned something.
  const addRecent = recent.add;
  useEffect(() => {
    if (queryEnabled && active.isSuccess && totalResults > 0) addRecent(initialQ);
  }, [queryEnabled, active.isSuccess, totalResults, initialQ, addRecent]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.blur();
    go(qInput, service);
  };

  const clear = () => {
    setQInput("");
    navigate("/search");
    inputRef.current?.focus();
  };

  const pickService = (s: SearchServiceType | "ALL") => {
    setService(s);
    const q = qInput.trim() || initialQ;
    if (q) go(q, s);
    else inputRef.current?.focus();
  };

  const chips: Array<{ key: SearchServiceType | "ALL"; label: string }> = [
    { key: "ALL", label: "All" },
    ...allServices.map((s) => ({ key: s, label: serviceConfig[s].label })),
  ];

  return (
    <AppLayout title="Search">
      <div className="mx-auto max-w-lg pb-6">
        <div className="sticky top-0 z-20 border-b border-border/60 bg-background/95 px-3 pb-3 pt-3 backdrop-blur">
          <form onSubmit={onSubmit} role="search" className="relative">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search people, news, events"
              aria-label="Search"
              className="pl-11 pr-12"
              autoComplete="off"
              enterKeyHint="search"
              inputMode="search"
              autoFocus={!initialQ}
            />
            {qInput.length > 0 && <ClearButton onClick={clear} />}
          </form>

          <div
            className="-mx-3 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 scrollbar-hide"
            role="tablist"
            aria-label="Result type"
          >
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={service === c.key}
                onClick={() => pickService(c.key)}
                className={cn(
                  "press h-11 shrink-0 snap-start rounded-full border px-4 text-sm font-semibold transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  service === c.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-3 pt-4" aria-live="polite">
          {!queryEnabled ? (
            <div className="space-y-6">
              <RecentSearches
                items={recent.items}
                onClear={recent.clear}
                onPick={(q) => {
                  setQInput(q);
                  go(q, service);
                }}
              />
              <section className="rise-in">
                <h2 className="mb-2 px-1 text-base font-bold">Browse by category</h2>
                <div className="grid grid-cols-2 gap-3">
                  {allServices.map((s) => {
                    const ui = serviceConfig[s];
                    const Icon = ui.icon;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => pickService(s)}
                        className="press-sm flex min-h-[64px] items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", ui.tone)}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="text-[15px] font-semibold">{ui.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 px-1 text-sm text-muted-foreground">
                  Pick a category, then type a name or keyword to search it.
                </p>
              </section>
            </div>
          ) : isLoading ? (
            <SearchResultsSkeleton sections={service === "ALL" ? 2 : 1} rows={3} />
          ) : isError ? (
            <ErrorState error={active.error} onRetry={() => void active.refetch()} retrying={active.isRefetching} />
          ) : totalResults === 0 ? (
            <div className="space-y-4">
              <EmptyState
                icon="search"
                title={`No results for \u201c${initialQ}\u201d`}
                description="Check the spelling, try a shorter keyword, or switch to All categories."
                action={{ label: "Clear search", onClick: clear }}
              />
            </div>
          ) : (
            <div className="space-y-5">
              <p className="px-1 text-sm text-muted-foreground" role="status">
                {totalResults} result{totalResults === 1 ? "" : "s"} for <span className="font-semibold text-foreground">{initialQ}</span>
              </p>
              {categories.map((cat, i) => {
                const ui = isSearchServiceType(cat.service)
                  ? serviceConfig[cat.service]
                  : { ...searchFallbackUi, label: cat.service };
                return <CategorySection key={cat.service} category={cat} ui={ui} query={initialQ} index={i} />;
              })}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
