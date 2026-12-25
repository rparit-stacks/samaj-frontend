import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Trophy } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { achieversApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AchievementCard, AchievementListSkeleton } from "@/components/achievements/AchievementParts";
import { categoryOf } from "@/components/achievements/achievement-utils";

type Tab = "approved" | "mine";

const TABS: { id: Tab; label: string }[] = [
  { id: "approved", label: "Community" },
  { id: "mine", label: "My submissions" },
];

export default function AchievementsList() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl: Tab = searchParams.get("tab") === "mine" ? "mine" : "approved";
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const [category, setCategory] = useState("all");

  useEffect(() => setTab(tabFromUrl), [tabFromUrl]);

  const onTabChange = (next: Tab) => {
    setTab(next);
    setCategory("all");
    setSearchParams(next === "mine" ? { tab: "mine" } : {}, { replace: true });
  };

  const query = useQuery({
    queryKey: ["achievers", "list", tab],
    queryFn: () => achieversApi.list({ view: tab, page: 0, size: 50 }),
  });

  const items = query.data?.content ?? [];
  const categories = useMemo(
    () => Array.from(new Set(items.map(categoryOf).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [items],
  );
  const visible = category === "all" ? items : items.filter((a) => categoryOf(a) === category);

  let content: React.ReactNode;
  if (query.isLoading) {
    content = <AchievementListSkeleton />;
  } else if (query.isError) {
    content = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isRefetching} />;
  } else if (visible.length === 0) {
    content = (
      <div className="rounded-2xl border border-border bg-card shadow-card">
        <EmptyState
          icon={<Trophy className="h-8 w-8 text-primary" />}
          title={category !== "all" ? "No achievements in this category" : tab === "mine" ? "You have not shared an achievement yet" : "No achievements published yet"}
          description={
            category !== "all"
              ? "Try another category."
              : tab === "mine"
                ? "Share an award, a result or a milestone. An admin reviews it before it goes live."
                : "Be the first to celebrate a community achievement."
          }
          action={category !== "all" ? { label: "Show all", onClick: () => setCategory("all") } : undefined}
        />
        {category === "all" && (
          <div className="flex justify-center pb-8">
            <Button asChild className="press min-h-11 gap-2">
              <Link to="/achievements/new">
                <Plus className="h-4 w-4" aria-hidden /> Add achievement
              </Link>
            </Button>
          </div>
        )}
      </div>
    );
  } else {
    content = (
      <ul className="grid gap-3 md:grid-cols-2">
        {visible.map((a, i) => (
          <AchievementCard key={a.id} a={a} index={i} showStatus={tab === "mine"} />
        ))}
      </ul>
    );
  }

  return (
    <AppLayout title="Achievers" pullToRefresh={async () => { await queryClient.refetchQueries({ queryKey: ["achievers", "list"], type: "active" }); }}>
      <div className="mx-auto max-w-4xl">
        <div className="sticky top-0 z-20 space-y-3 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="hidden items-center gap-3 md:flex">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/20 text-secondary-foreground" aria-hidden>
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold leading-tight">Achievers</h1>
                <p className="text-sm text-muted-foreground">Celebrating the pride of our community</p>
              </div>
            </div>
            <div role="radiogroup" aria-label="Show achievements" className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-muted p-1 md:max-w-xs md:flex-none">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={tab === t.id}
                  onClick={() => onTabChange(t.id)}
                  className={cn(
                    "press min-h-[40px] rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Button asChild className="press hidden min-h-11 gap-2 md:inline-flex">
              <Link to="/achievements/new">
                <Plus className="h-4 w-4" aria-hidden /> Add achievement
              </Link>
            </Button>
          </div>

          {categories.length > 0 && (
            <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 scrollbar-hide md:mx-0 md:px-0" role="group" aria-label="Filter by category">
              {["all", ...categories].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={cn(
                    "press inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    category === c ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground",
                  )}
                >
                  {c === "all" ? "All" : c}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 pb-24 md:p-6 md:pb-6">{content}</div>
      </div>

      <Link
        to="/achievements/new"
        aria-label="Add achievement"
        className="press fixed right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:hidden"
        style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <Plus className="h-5 w-5" aria-hidden /> Add
      </Link>
    </AppLayout>
  );
}
