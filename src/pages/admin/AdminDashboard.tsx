import { AlertTriangle, Calendar, ChevronRight, FileText, MessageSquare, Newspaper, Pin, RefreshCw, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminPageHeader } from "@/components/admin/kit/AdminPageHeader";
import { AdminStatsSkeleton } from "@/components/admin/kit/AdminSkeletons";
import { adminCommunityApi, adminDocumentsApi, adminEmergencyApi, adminEventsApi, adminNewsApi, adminSystemApi } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface TileProps {
  title: string;
  hint: string;
  icon: LucideIcon;
  to: string;
  value?: number;
  loading: boolean;
  error: unknown;
  failed: boolean;
  onRetry: () => void;
}

function Tile({ title, hint, icon: Icon, to, value, loading, error, failed, onRetry }: TileProps) {
  return (
    <div className="relative rounded-2xl border border-border bg-card p-4 shadow-sm">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      {loading ? (
        <>
          <Skeleton className="h-8 w-14" />
          <Skeleton className="mt-2 h-3 w-24" />
        </>
      ) : failed ? (
        <>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{friendlyError(error).title}</p>
          <button type="button" onClick={onRetry} className="press mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-medium">
            <RefreshCw className="h-4 w-4" aria-hidden /> Retry
          </button>
        </>
      ) : (
        <Link to={to} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${title}: ${value ?? 0}. ${hint}`}>
          <p className="text-3xl font-bold tracking-tight text-foreground">{value ?? 0}</p>
          <p className="mt-1 text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </Link>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const me = useQuery({ queryKey: ["admin", "system", "me"], queryFn: adminSystemApi.me });
  const m = me.data;
  const isParent = !!m && (m.fullAccess || m.parentAdmin || String(m.role).toUpperCase() === "ADMIN");
  const keys = new Set((m?.assignedServiceKeys ?? []).map((k) => String(k).toUpperCase()));
  const can = (k: string) => !!m && (isParent || keys.has(k));

  const news = useQuery({ queryKey: ["admin", "news", "stats"], queryFn: adminNewsApi.getStats, enabled: can("NEWS") });
  const docs = useQuery({ queryKey: ["admin", "documents", "pending"], queryFn: adminDocumentsApi.listPending, enabled: can("DOCUMENTS") });
  const sos = useQuery({ queryKey: ["admin", "emergencies", "all"], queryFn: adminEmergencyApi.listAll, enabled: can("EMERGENCY") });
  const events = useQuery({ queryKey: ["admin", "events", "list"], queryFn: () => adminEventsApi.list({ sort: "list" }), enabled: can("EVENTS") });
  const community = useQuery({ queryKey: ["admin", "community", "analytics"], queryFn: adminCommunityApi.myAnalytics, enabled: can("COMMUNITY") });

  const activeSos = (sos.data ?? []).filter((e) => e.status === "OPEN" || e.status === "IN_PROGRESS" || e.status === "HELP_RECEIVED");

  // Tiles only for sections this admin may open.
  const tiles: Array<TileProps & { key: string }> = [];
  const add = (key: string, q: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }, p: Pick<TileProps, "title" | "hint" | "icon" | "to" | "value">) =>
    can(key) && tiles.push({ key: p.title, ...p, loading: q.isLoading, failed: q.isError, error: q.error, onRetry: () => q.refetch() });
  add("NEWS", news, { title: "News articles", hint: "Total published", icon: Newspaper, to: "/admin/content", value: news.data?.total });
  add("NEWS", news, { title: "Pinned news", hint: "Highlighted on home", icon: Pin, to: "/admin/content", value: news.data?.pinned });
  add("DOCUMENTS", docs, { title: "Documents to review", hint: "Waiting for approval", icon: FileText, to: "/admin/documents", value: docs.data?.length });
  add("EMERGENCY", sos, { title: "Active emergencies", hint: "Open or in progress", icon: AlertTriangle, to: "/admin/emergency", value: activeSos.length });
  add("EVENTS", events, { title: "Events", hint: "Total listed", icon: Calendar, to: "/admin/events", value: events.data?.length });
  add("COMMUNITY", community, { title: "Your community posts", hint: "From your analytics", icon: MessageSquare, to: "/admin/community", value: community.data?.totalPosts });

  const actions: Array<{ to: string; label: string; icon: LucideIcon; note?: string }> = [];
  if (can("DOCUMENTS")) actions.push({ to: "/admin/documents", label: "Review pending documents", icon: FileText, note: docs.data ? `${docs.data.length} waiting` : undefined });
  if (can("NEWS")) actions.push({ to: "/admin/content", label: "Manage news", icon: Newspaper });
  if (can("EMERGENCY")) actions.push({ to: "/admin/emergency", label: "View emergencies", icon: AlertTriangle, note: sos.data ? `${activeSos.length} active` : undefined });
  if (can("EVENTS")) actions.push({ to: "/admin/events", label: "Manage events", icon: Calendar });

  return (
    <AdminLayout>
      <AdminPageHeader title="Dashboard" description="A live overview of the sections you manage." />

      {me.isLoading ? (
        <AdminStatsSkeleton count={4} />
      ) : me.isError ? (
        <ErrorState error={me.error} onRetry={() => me.refetch()} retrying={me.isRefetching} />
      ) : tiles.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-8 w-8 text-primary" />}
          title="No sections assigned yet"
          description="Ask the parent admin to give you access to the sections you should manage. They will appear here and in the menu."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {tiles.map((t, i) => (
              <div key={t.key} className="rise-in" style={{ ["--i" as string]: i }}>
                <Tile {...t} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {actions.length > 0 && (
              <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5" aria-labelledby="qa-title">
                <h2 id="qa-title" className="mb-3 text-lg font-bold">Quick actions</h2>
                <ul className="space-y-2">
                  {actions.map((a) => (
                    <li key={a.to + a.label}>
                      <Link to={a.to} className="press flex min-h-12 items-center gap-3 rounded-xl border border-border bg-background px-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><a.icon className="h-4 w-4" aria-hidden /></span>
                        <span className="flex-1 text-sm font-medium">{a.label}</span>
                        {a.note && <span className="text-xs text-muted-foreground">{a.note}</span>}
                        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className={cn("rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5", actions.length === 0 && "lg:col-span-2")} aria-labelledby="access-title">
              <h2 id="access-title" className="mb-3 text-lg font-bold">Your access</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2"><dt className="text-muted-foreground">Role</dt><dd className="font-medium">{isParent ? "Parent admin" : "Sub admin"}</dd></div>
                <div className="flex justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2"><dt className="text-muted-foreground">Full access</dt><dd className="font-medium">{m?.fullAccess ? "Yes" : "No"}</dd></div>
                {!isParent && <div className="flex justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2"><dt className="text-muted-foreground">Sections assigned</dt><dd className="font-medium">{keys.size}</dd></div>}
              </dl>
              {!isParent && <p className="mt-3 text-sm text-muted-foreground">Sub admins can only open the sections the parent admin has assigned to them.</p>}
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
