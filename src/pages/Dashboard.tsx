import { AppLayout } from "@/components/layout/AppLayout";
import { SectionHeader } from "@/components/ui/section-header";
import { NewsCard } from "@/components/ui/news-card";
import { EventCard } from "@/components/ui/event-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { BannerCarousel } from "@/components/BannerCarousel";
import { AchieversMarquee } from "@/components/AchieversMarquee";
import {
  HomeSkeleton,
  NewsSectionSkeleton,
  EventsSectionSkeleton,
} from "@/components/home/HomeSkeleton";
import {
  Calendar,
  Newspaper,
  AlertTriangle,
  MessageSquare,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  Eye,
  ChevronRight,
  Search as SearchIcon,
  GraduationCap,
  Loader2,
  X,
  Lightbulb,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  newsApi,
  emergencyApi,
  searchApi,
  eventsApi,
  userApi,
  type NewsItem,
  type EmergencyItem,
  type SearchResultDto,
  type EventItem,
  type UserProfile,
} from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { SERVICE_GRID_ITEMS } from "@/lib/serviceGridItems";

/* ─── Helpers ─── */

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/** YYYY-MM-DD in local timezone for comparing with API event dates */
function localTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* ─── Small presentational pieces ─── */

function EmptyBox({ icon: Icon, text }: { icon: typeof Calendar; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
        <Icon className="h-5 w-5 text-muted-foreground" aria-hidden />
      </div>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/* ─── Dashboard Component ─── */

export default function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q.trim(), 280);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const profileQuery = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: isAuthenticated,
  });
  const profile = profileQuery.data;

  const newsQuery = useQuery({
    queryKey: ["news", "dashboard", "latest"],
    queryFn: () => newsApi.list({ page: 0, size: 3 }),
  });

  const emergencyQuery = useQuery<EmergencyItem[]>({
    queryKey: ["emergencies", "all"],
    queryFn: () => emergencyApi.listAll(),
  });

  const eventsQuery = useQuery<EventItem[]>({
    queryKey: ["events", "dashboard"],
    queryFn: () => eventsApi.list({ sort: "list" }),
  });

  const upcomingDashboardEvents = useMemo(() => {
    const today = localTodayIsoDate();
    return (eventsQuery.data ?? []).filter((e) => e.date >= today).slice(0, 3);
  }, [eventsQuery.data]);

  const latestNews: NewsItem[] = newsQuery.data?.content ?? [];
  const activeEmergencies = (emergencyQuery.data ?? []).filter(
    (e) => e.status === "OPEN" || e.status === "IN_PROGRESS",
  );
  const latestEmergency = activeEmergencies[0] ?? null;

  const allLoading = newsQuery.isLoading && emergencyQuery.isLoading && eventsQuery.isLoading;
  const allFailed = newsQuery.isError && emergencyQuery.isError && eventsQuery.isError;

  const searchQuery = useQuery({
    queryKey: ["globalSearch", "dashboard", debouncedQ],
    queryFn: () => searchApi.searchAll({ q: debouncedQ, page: 0, size: 8 }),
    enabled: debouncedQ.length >= 2,
  });

  const flatResults: SearchResultDto[] = useMemo(() => {
    const cats = searchQuery.data?.categories ?? [];
    return cats.flatMap((c) => c.results).slice(0, 8);
  }, [searchQuery.data?.categories]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = wrapRef.current;
      if (!el) return;
      if (el.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const handlePullRefresh = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["news"] }),
      qc.invalidateQueries({ queryKey: ["emergencies"] }),
      qc.invalidateQueries({ queryKey: ["events", "dashboard"] }),
      qc.invalidateQueries({ queryKey: ["banners"] }),
      qc.invalidateQueries({ queryKey: ["achievers"] }),
      qc.invalidateQueries({ queryKey: ["userProfile"] }),
      qc.invalidateQueries({ queryKey: ["globalSearch", "dashboard"], exact: false }),
    ]);
  }, [qc]);

  const retryAll = () => {
    void newsQuery.refetch();
    void emergencyQuery.refetch();
    void eventsQuery.refetch();
  };

  const name =
    profile?.fullName?.trim() ||
    (typeof user?.metadata?.name === "string" ? (user.metadata.name as string) : "") ||
    user?.email?.split("@")[0] ||
    "";
  const firstName = name.split(" ")[0] ?? "";
  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "S";
  const avatarUrl = profile?.avatarUrl ?? null;
  const today = new Date();
  const dateLine = today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  const submitSearch = () => {
    const next = q.trim();
    if (!next) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(next)}`);
  };

  const tileClass =
    "press-sm flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm min-h-[64px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

  return (
    <AppLayout title="Home" pullToRefresh={handlePullRefresh}>
      <div className="min-h-full w-full max-w-6xl mx-auto px-4 py-4 md:px-6 md:py-6 space-y-6 md:space-y-8">
        {allLoading ? (
          <HomeSkeleton />
        ) : allFailed ? (
          <ErrorState
            error={newsQuery.error ?? emergencyQuery.error ?? eventsQuery.error}
            onRetry={retryAll}
            retrying={newsQuery.isFetching || emergencyQuery.isFetching || eventsQuery.isFetching}
          />
        ) : (
          <>
            {/* Greeting */}
            <Link
              to="/profile"
              className="press-sm rise-in flex items-center gap-3 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Open your profile"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-base font-semibold text-primary-foreground ring-2 ring-background shadow-sm">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold leading-tight text-foreground">
                  {greetingFor(today.getHours())}
                  {firstName ? `, ${firstName}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">{dateLine}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />
            </Link>

            {/* Search (server-connected) */}
            <div ref={wrapRef} className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch();
                }}
                className="relative"
              >
                <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={() => setOpen(true)}
                  placeholder="Search people, news, events…"
                  aria-label="Search people, news, events"
                  className="rounded-full pl-11 pr-12"
                  autoComplete="off"
                  inputMode="search"
                  enterKeyHint="search"
                />
                {q.trim().length > 0 ? (
                  <button
                    type="button"
                    className="press absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full"
                    onClick={() => {
                      setQ("");
                      setOpen(false);
                    }}
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4 text-muted-foreground" />
                  </button>
                ) : searchQuery.isFetching ? (
                  <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                ) : null}
              </form>

              {open && debouncedQ.length >= 2 && (
                <div className="absolute z-40 mt-2 w-full overflow-hidden rounded-2xl border border-border bg-background shadow-card">
                  {searchQuery.isLoading ? (
                    <div role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Searching…
                    </div>
                  ) : searchQuery.isError ? (
                    <ErrorState compact error={searchQuery.error} onRetry={() => searchQuery.refetch()} retrying={searchQuery.isRefetching} className="border-0" />
                  ) : flatResults.length === 0 ? (
                    <div className="p-4 text-sm text-muted-foreground">No results for “{debouncedQ}”.</div>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {flatResults.map((r) => (
                        <button
                          key={`${r.service}:${r.id}`}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate(r.link);
                          }}
                          className="press w-full min-h-[56px] px-4 py-3 text-left active:bg-muted/60"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                              {r.service === "EXAMS" ? (
                                <GraduationCap className="h-4 w-4 text-primary" />
                              ) : (
                                <SearchIcon className="h-4 w-4 text-primary" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">{r.title}</p>
                              {(r.subtitle ?? "").trim().length > 0 && (
                                <p className="truncate text-xs text-muted-foreground">{r.subtitle}</p>
                              )}
                            </div>
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </button>
                      ))}
                      <div className="p-2">
                        <Button variant="outline" className="press min-h-11 w-full rounded-xl" onClick={submitSearch}>
                          View all results
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Banner Carousel */}
            <BannerCarousel />

            {/* Emergencies (only when open ones exist) */}
            {emergencyQuery.isError ? (
              <ErrorState compact error={emergencyQuery.error} onRetry={() => emergencyQuery.refetch()} retrying={emergencyQuery.isRefetching} />
            ) : latestEmergency ? (
              <section aria-label="Active emergency" className="rise-in">
                <div
                  role="link"
                  tabIndex={0}
                  className="press-sm cursor-pointer overflow-hidden rounded-2xl border border-destructive/25 bg-destructive/5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  onClick={() => navigate("/emergency")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate("/emergency");
                    }
                  }}
                >
                  <div className="flex items-start gap-3 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
                      <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
                        <span className="text-xs font-bold uppercase tracking-wider text-destructive">Emergency</span>
                      </span>
                      <h2 className="text-lg font-bold leading-snug text-foreground">{latestEmergency.title}</h2>
                      {latestEmergency.description && (
                        <p className="line-clamp-2 text-sm text-muted-foreground">{latestEmergency.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {latestEmergency.city && (
                          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{latestEmergency.city}</span>
                        )}
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{timeAgo(latestEmergency.createdAt)}</span>
                        <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{latestEmergency.viewCount}</span>
                      </div>
                      {/* tel/wa are <a>: no nested anchors */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {latestEmergency.contactPreferences.phone && (
                          <a
                            href={`tel:${latestEmergency.contactPreferences.phone}`}
                            className={cn(buttonVariants({ size: "sm" }), "press min-h-11 gap-1.5 rounded-full bg-destructive px-5 text-sm font-semibold text-destructive-foreground no-underline hover:bg-destructive/90")}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Phone className="h-4 w-4" /> Call now
                          </a>
                        )}
                        {latestEmergency.contactPreferences.whatsapp && (
                          <a
                            href={`https://wa.me/${latestEmergency.contactPreferences.whatsapp.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                              `Hi, I saw your emergency on Samaj.\nEmergency: ${latestEmergency.title}\nID: ${latestEmergency.id}`,
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "press min-h-11 gap-1.5 rounded-full px-5 text-sm font-semibold no-underline")}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MessageCircle className="h-4 w-4" /> WhatsApp
                          </a>
                        )}
                        {activeEmergencies.length > 1 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="press min-h-11 gap-1 rounded-full px-4 text-sm font-semibold text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate("/emergency");
                            }}
                          >
                            +{activeEmergencies.length - 1} more
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Quick actions */}
            <section aria-label="Community services" className="space-y-3">
              <SectionHeader title="Community services" action={{ label: "See all", to: "/services" }} />
              <div className="grid grid-cols-4 gap-x-2 gap-y-3 md:grid-cols-8">
                {SERVICE_GRID_ITEMS.slice(0, 8).map((s, i) => (
                  <Link
                    key={s.to}
                    to={s.to}
                    style={{ "--i": i } as React.CSSProperties}
                    className="press rise-in flex min-h-[44px] flex-col items-center gap-1.5 rounded-2xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className={cn("flex h-14 w-14 items-center justify-center rounded-2xl", s.color)}>
                      <s.icon className="h-6 w-6" aria-hidden />
                    </div>
                    <span className="w-full truncate text-center text-xs font-medium text-foreground">{s.label}</span>
                  </Link>
                ))}
              </div>
            </section>

            <AchieversMarquee />

            {/* Main content: news + side column */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
              <section aria-label="Latest news" className="min-w-0 space-y-3 lg:col-span-2">
                <SectionHeader title="Latest news" action={{ label: "See all", to: "/news" }} />
                {newsQuery.isLoading ? (
                  <NewsSectionSkeleton />
                ) : newsQuery.isError ? (
                  <ErrorState compact error={newsQuery.error} onRetry={() => newsQuery.refetch()} retrying={newsQuery.isRefetching} />
                ) : latestNews.length === 0 ? (
                  <EmptyBox icon={Newspaper} text="No news yet. Check back soon." />
                ) : (
                  <div className="space-y-3">
                    <div className="rise-in" style={{ "--i": 0 } as React.CSSProperties}>
                      <NewsCard
                        id={String(latestNews[0]!.id)}
                        title={latestNews[0]!.title}
                        summary={latestNews[0]!.summary}
                        category={latestNews[0]!.categoryName}
                        date={formatDate(latestNews[0]!.publishedAt)}
                        image={latestNews[0]!.imageUrl ?? undefined}
                        isPinned={latestNews[0]!.pinned}
                        isNew={false}
                        variant="featured"
                      />
                    </div>
                    {latestNews.slice(1).map((news, i) => (
                      <div key={news.id} className="rise-in" style={{ "--i": i + 1 } as React.CSSProperties}>
                        <NewsCard
                          id={String(news.id)}
                          title={news.title}
                          summary={news.summary}
                          category={news.categoryName}
                          date={formatDate(news.publishedAt)}
                          image={news.imageUrl ?? undefined}
                          isPinned={news.pinned}
                          isNew={false}
                          variant="compact"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="min-w-0 space-y-6">
                <section aria-label="Upcoming events" className="space-y-3">
                  <SectionHeader title="Upcoming events" action={{ label: "See all", to: "/events" }} />
                  {eventsQuery.isLoading ? (
                    <EventsSectionSkeleton />
                  ) : eventsQuery.isError ? (
                    <ErrorState compact error={eventsQuery.error} onRetry={() => eventsQuery.refetch()} retrying={eventsQuery.isRefetching} />
                  ) : upcomingDashboardEvents.length === 0 ? (
                    <EmptyBox icon={Calendar} text="No upcoming events right now." />
                  ) : (
                    <div className="space-y-3">
                      {upcomingDashboardEvents.map((event, i) => (
                        <div key={event.id} className="rise-in" style={{ "--i": i } as React.CSSProperties}>
                          <EventCard
                            id={event.id}
                            title={event.title}
                            type={event.type}
                            date={event.date}
                            time={event.time}
                            location={event.location}
                            attendees={event.goingCount}
                            variant="compact"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section aria-label="Community" className="space-y-3">
                  <SectionHeader title="Community" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <Link to="/feeds" className={tileClass}>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                        <MessageSquare className="h-5 w-5 text-primary" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">Community wall</p>
                        <p className="text-xs text-muted-foreground">Posts and discussions</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                    <Link to="/suggestions" className={tileClass}>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/20">
                        <Lightbulb className="h-5 w-5 text-secondary-foreground" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">Suggestions</p>
                        <p className="text-xs text-muted-foreground">Share ideas with the community</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
