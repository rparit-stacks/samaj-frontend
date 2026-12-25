import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Eye, Heart, HeartHandshake, Pencil, Plus, ShieldOff, Settings2, Star, Users } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { matrimonyApi, type MatrimonyProfileSummaryItem } from "@/lib/api";
import { MyProfilesSkeleton } from "@/components/matrimony/form-parts";
import { STATUS_LABEL } from "@/components/matrimony/form-state";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<string, string> = {
  ACTIVE: "bg-success/10 text-success",
  DRAFT: "bg-warning/15 text-foreground",
  PAUSED: "bg-muted text-muted-foreground",
  ARCHIVED: "bg-muted text-muted-foreground",
};

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function ProfileCard({ p, index }: { p: MatrimonyProfileSummaryItem; index: number }) {
  const isDraft = p.status === "DRAFT";
  const pct = Math.max(0, Math.min(100, p.completionPercent));
  const actionCls = "press h-11 gap-1.5 px-2";
  return (
    <li className="rise-in" style={{ "--i": index } as React.CSSProperties}>
      <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary" aria-hidden>
            {initials(p.displayName) || <Heart className="h-6 w-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{p.displayName}</p>
            <p className="truncate text-sm text-muted-foreground">
              {p.profileSubject === "RELATIVE" ? `For ${p.relativeRelation?.trim() || "someone else"}` : "For myself"}
            </p>
          </div>
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_TONE[p.status] ?? "bg-muted text-muted-foreground")}>
            {STATUS_LABEL[p.status] ?? p.status}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>{isDraft ? `Draft, step ${Math.min(p.draftStep, 6)} of 6` : "Profile completion"}</span>
            <span className="font-medium tabular-nums text-foreground">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Profile completion">
            <div className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out" style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button variant={isDraft ? "default" : "outline"} className={actionCls} asChild>
            <Link to={`/matrimony/profile/${p.id}/edit`}>
              <Pencil className="h-4 w-4" aria-hidden />
              {isDraft ? "Continue" : "Edit"}
            </Link>
          </Button>
          <Button variant="outline" className={actionCls} asChild>
            <Link to={`/matrimony/${p.id}`}>
              <Eye className="h-4 w-4" aria-hidden />
              Preview
            </Link>
          </Button>
          <Button variant="outline" className={actionCls} asChild>
            <Link to={`/matrimony/profile/${p.id}/settings`}>
              <Settings2 className="h-4 w-4" aria-hidden />
              Settings
            </Link>
          </Button>
        </div>
      </div>
    </li>
  );
}

function StatTile({ to, title, value, icon: Icon }: { to: string; title: string; value: number; icon: typeof Heart }) {
  return (
    <Link
      to={to}
      className={cn(
        "press-sm flex h-20 min-w-0 items-center gap-3 rounded-2xl border border-border/60 bg-card px-3 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        value === 0 && "opacity-70"
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-bold leading-tight tabular-nums">{value}</span>
        <span className="block truncate text-sm leading-tight text-muted-foreground">{title}</span>
      </span>
    </Link>
  );
}

export default function MatrimonyMy() {
  const navigate = useNavigate();
  const meQ = useQuery({
    queryKey: ["matrimony-me"],
    queryFn: () => matrimonyApi.meSummary(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const hasProfiles = (meQ.data?.profiles.length ?? 0) > 0;
  // Activity only matters once a profile exists, so a new user triggers one request, not two.
  const dashQ = useQuery({
    queryKey: ["matrimony-dashboard"],
    queryFn: () => matrimonyApi.dashboard(),
    enabled: hasProfiles,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const dash = dashQ.data;
  const stats = dash
    ? [
        { title: "Interests sent", value: dash.interestsSent, icon: Heart },
        { title: "Interests received", value: dash.interestsReceived, icon: HeartHandshake },
        { title: "Matches", value: dash.interestsAccepted, icon: Users },
        { title: "Profile views", value: dash.profileViewsTotal, icon: Eye },
        { title: "Shortlist", value: dash.shortlistCount, icon: Star },
        { title: "Blocked", value: dash.blockedUsersCount, icon: ShieldOff },
      ].filter((s) => typeof s.value === "number")
    : [];

  return (
    <MatrimonyLayout title="My matrimony profiles">
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-8 md:p-6">
        {meQ.isLoading ? (
          <MyProfilesSkeleton />
        ) : meQ.isError ? (
          <ErrorState error={meQ.error} onRetry={() => meQ.refetch()} retrying={meQ.isRefetching} compact />
        ) : !hasProfiles ? (
          <EmptyState
            icon="heart"
            title="Create your profile"
            description="Create a profile to browse matches and receive interests. You can save it as a draft and finish later."
            action={{ label: "Create profile", onClick: () => navigate("/matrimony/profile/new") }}
          />
        ) : (
          <>
            <section aria-label="Your profiles" className="space-y-3">
              <ul className="space-y-4">
                {meQ.data!.profiles.map((p, i) => (
                  <ProfileCard key={p.id} p={p} index={Math.min(i, 8)} />
                ))}
              </ul>
              <Button variant="outline" className="press h-12 w-full gap-2" asChild>
                <Link to="/matrimony/profile/new">
                  <Plus className="h-4 w-4" aria-hidden />
                  Add another profile
                </Link>
              </Button>
            </section>

            <section aria-label="Activity" className="space-y-3">
              {dashQ.isLoading ? (
                <div className="grid grid-cols-2 gap-3" role="status" aria-label="Loading activity">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-20 rounded-2xl" />
                  ))}
                </div>
              ) : dashQ.isError ? (
                <ErrorState error={dashQ.error} onRetry={() => dashQ.refetch()} retrying={dashQ.isRefetching} compact />
              ) : stats.length > 0 ? (
                <>
                  <h2 className="px-1 text-base font-semibold">Activity</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {stats.map((s) => (
                      <StatTile key={s.title} to="/matrimony/dashboard" title={s.title} value={s.value} icon={s.icon} />
                    ))}
                  </div>
                </>
              ) : null}
            </section>
          </>
        )}
      </div>
    </MatrimonyLayout>
  );
}
