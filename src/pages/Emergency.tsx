import { useCallback, useMemo, useState } from "react";
import { useMatch, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, ShieldCheck, Siren, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { emergencyApi, type DashboardStats, type EmergencyItem } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { EmergencyListCard } from "@/components/emergency/EmergencyListCard";
import { EmergencyListSkeleton } from "@/components/emergency/EmergencySkeleton";
import {
  EditEmergencyDialog,
  EmergencyDetailDialog,
  HelpersDialog,
  ResolveEmergencyDialog,
  type EditValues,
  type ResolveValues,
} from "@/components/emergency/EmergencyDialogs";
import { CreateEmergencySheet } from "@/components/emergency/CreateEmergencySheet";
import { isActiveStatus } from "@/components/emergency/emergency-utils";

type Scope = "feed" | "mine";
type StatusFilter = "ACTIVE" | "IN_PROGRESS" | "RESOLVED" | "ALL";
type Sort = "newest" | "oldest" | "urgent";

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: "ACTIVE", label: "Open" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "RESOLVED", label: "Resolved" },
  { id: "ALL", label: "All" },
];

function matchesStatus(e: EmergencyItem, f: StatusFilter) {
  if (f === "ALL") return true;
  if (f === "ACTIVE") return e.status === "OPEN" || e.status === "HELP_RECEIVED";
  if (f === "IN_PROGRESS") return e.status === "IN_PROGRESS";
  return e.status === "RESOLVED" || e.status === "CLOSED";
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string; badge?: number }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-muted p-1">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "press flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {o.label}
            {!!o.badge && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emergency px-1.5 text-[11px] font-bold text-emergency-foreground">
                {o.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function Emergency() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const myUserId = user?.id ?? "";
  // /emergency/create deep link opens the same sheet over the list.
  const onCreateRoute = !!useMatch("/emergency/create");
  const [createOpen, setCreateOpen] = useState(onCreateRoute);

  const [scope, setScope] = useState<Scope>("feed");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState("ALL");
  const [filterCity, setFilterCity] = useState("");
  const [sortBy, setSortBy] = useState<Sort>("urgent");

  const [editing, setEditing] = useState<EmergencyItem | null>(null);
  const [resolving, setResolving] = useState<EmergencyItem | null>(null);
  const [helpersFor, setHelpersFor] = useState<EmergencyItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const detailIdRaw = searchParams.get("emergencyId");
  const detailId = detailIdRaw && Number.isFinite(Number(detailIdRaw)) ? Number(detailIdRaw) : null;

  const allQuery = useQuery<EmergencyItem[]>({
    queryKey: ["emergencies", "all"],
    queryFn: () => emergencyApi.listAll(),
  });
  const mineQuery = useQuery<EmergencyItem[]>({
    queryKey: ["emergencies", "mine"],
    queryFn: () => emergencyApi.listMine(),
  });
  const statsQuery = useQuery<DashboardStats>({
    queryKey: ["emergencies", "stats"],
    queryFn: () => emergencyApi.getDashboardStats(),
  });

  const activeQuery = scope === "mine" ? mineQuery : allQuery;
  const myActiveCount = (mineQuery.data ?? []).filter((e) => isActiveStatus(e.status)).length;

  const refreshAll = useCallback(
    () => qc.invalidateQueries({ queryKey: ["emergencies"] }),
    [qc],
  );

  const visibleList = useMemo(() => {
    let list = scope === "mine" ? [...(mineQuery.data ?? [])] : (allQuery.data ?? []).filter((e) => e.status !== "CANCELLED");
    list = list.filter((e) => matchesStatus(e, statusFilter));
    if (filterType !== "ALL") list = list.filter((e) => e.type === filterType);
    const q = filterCity.toLowerCase().trim();
    if (q) {
      list = list.filter(
        (e) => e.city?.toLowerCase().includes(q) || e.area?.toLowerCase().includes(q) || e.state?.toLowerCase().includes(q),
      );
    }
    const t = (s: string) => new Date(s).getTime();
    const order: Record<string, number> = { OPEN: 0, IN_PROGRESS: 1, HELP_RECEIVED: 2, RESOLVED: 3, CLOSED: 4, CANCELLED: 5 };
    return list.sort((a, b) => {
      if (sortBy === "newest") return t(b.createdAt) - t(a.createdAt);
      if (sortBy === "oldest") return t(a.createdAt) - t(b.createdAt);
      const diff = (order[a.status] ?? 5) - (order[b.status] ?? 5);
      return diff !== 0 ? diff : t(b.createdAt) - t(a.createdAt);
    });
  }, [scope, mineQuery.data, allQuery.data, statusFilter, filterType, filterCity, sortBy]);

  const filtersActive = statusFilter !== "ALL" || filterType !== "ALL" || !!filterCity.trim();
  const clearFilters = () => {
    setStatusFilter("ALL");
    setFilterType("ALL");
    setFilterCity("");
  };

  /* Analytics pings must never block the user, but failures are logged, not swallowed. */
  const trackView = (id: number) => {
    emergencyApi.trackView(id).catch((err) => console.warn("trackView failed", err));
  };
  const trackContact = (id: number) => {
    emergencyApi.trackContactClick(id).catch((err) => console.warn("trackContactClick failed", err));
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => emergencyApi.delete(id),
    onMutate: (id) => setDeletingId(id),
    onSuccess: () => {
      toast({ title: "Emergency deleted" });
      void refreshAll();
    },
    onError: (err) => toast({ title: "Could not delete", description: friendlyErrorText(err), variant: "destructive" }),
    onSettled: () => setDeletingId(null),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, v }: { id: number; v: EditValues }) =>
      emergencyApi.update(id, {
        title: v.title.trim(),
        description: v.description.trim(),
        area: v.area || undefined,
        city: v.city || undefined,
        state: v.state || undefined,
        country: v.country || undefined,
        landmark: v.landmark || undefined,
        contactPhone: v.contactPhone || undefined,
        contactWhatsapp: v.contactWhatsapp || undefined,
        contactEmail: v.contactEmail || undefined,
        allowPhone: !!v.contactPhone,
        allowWhatsapp: !!v.contactWhatsapp,
        allowEmail: !!v.contactEmail,
      }),
    onSuccess: () => {
      toast({ title: "Emergency updated" });
      setEditing(null);
      void refreshAll();
    },
    onError: (err) => toast({ title: "Could not save changes", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, v }: { id: number; v: ResolveValues }) =>
      emergencyApi.resolve(id, {
        helperUserId: v.external ? undefined : v.helperUserId.trim(),
        externalHelper: v.external,
        externalHelperNote: v.external ? v.note : undefined,
        note: v.external ? undefined : v.note,
      }),
    onSuccess: () => {
      toast({ title: "Marked as resolved", description: "Thank you for updating the community." });
      setResolving(null);
      void refreshAll();
    },
    onError: (err) => toast({ title: "Could not mark resolved", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const handleDelete = async (id: number) => {
    const ok = await confirm({
      title: "Delete this emergency?",
      description: "It will be removed for everyone and this cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(id);
  };

  const stats = statsQuery.data;

  return (
    <AppLayout title="Emergency" pullToRefresh={async () => void (await refreshAll())}>
      {confirmDialog}
      <div className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-4">
        {/* Intro + primary action */}
        <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emergency/10 text-emergency">
              <Siren className="h-6 w-6" aria-hidden />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold leading-tight text-foreground">Community help</h1>
              <p className="mt-1 text-sm text-muted-foreground">Ask your samaj for urgent help, or respond to a request nearby.</p>
            </div>
          </div>
          <Button
            className="press mt-4 min-h-[52px] w-full bg-emergency text-base text-emergency-foreground hover:bg-emergency/90"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-5 w-5" aria-hidden />
            Request help
          </Button>
          {stats && (
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
              {[
                { label: "Open now", value: stats.activeEmergencies },
                { label: "Resolved", value: stats.resolvedEmergencies },
                { label: "People helped", value: stats.totalPeopleHelped },
              ].map((s) => (
                <div key={s.label}>
                  <dd className="text-xl font-bold tabular-nums text-foreground">{s.value}</dd>
                  <dt className="text-xs text-muted-foreground">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* Filters */}
        <section className="space-y-3">
          <Segmented<Scope>
            label="Show"
            value={scope}
            onChange={setScope}
            options={[
              { id: "feed", label: "Community" },
              { id: "mine", label: "My requests", badge: myActiveCount },
            ]}
          />
          <Segmented<StatusFilter> label="Status" value={statusFilter} onChange={setStatusFilter} options={STATUS_TABS} />
          <div className="grid grid-cols-2 gap-3">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger aria-label="Filter by type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All types</SelectItem>
                <SelectItem value="MEDICAL">Medical</SelectItem>
                <SelectItem value="ACCIDENT">Accident</SelectItem>
                <SelectItem value="FINANCIAL">Financial</SelectItem>
                <SelectItem value="BLOOD">Blood</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as Sort)}>
              <SelectTrigger aria-label="Sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="urgent">Most urgent</SelectItem>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="oldest">Oldest</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              className="pl-10 pr-11"
              placeholder="Search by city or area"
              aria-label="Search by city or area"
              value={filterCity}
              onChange={(ev) => setFilterCity(ev.target.value)}
            />
            {filterCity && (
              <button
                type="button"
                aria-label="Clear search"
                className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground"
                onClick={() => setFilterCity("")}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        </section>

        {/* List */}
        <section aria-live="polite">
          {activeQuery.isLoading ? (
            <EmergencyListSkeleton />
          ) : activeQuery.isError ? (
            <ErrorState error={activeQuery.error} onRetry={() => activeQuery.refetch()} retrying={activeQuery.isRefetching} />
          ) : visibleList.length === 0 ? (
            filtersActive ? (
              <EmptyState
                icon={<Search className="h-8 w-8 text-primary" />}
                title="No matching requests"
                description="Nothing fits these filters. Try clearing them."
                action={{ label: "Clear filters", onClick: clearFilters }}
              />
            ) : (
              <EmptyState
                icon={<ShieldCheck className="h-8 w-8 text-primary" />}
                title={scope === "mine" ? "You have no requests" : "No active emergencies"}
                description={
                  scope === "mine"
                    ? "If you ever need urgent help, your samaj is here."
                    : "Everything is calm right now. If you need help, ask the community."
                }
                action={{ label: "Request help", onClick: () => setCreateOpen(true) }}
              />
            )
          ) : (
            <div className="space-y-3">
              {visibleList.map((e, i) => (
                <EmergencyListCard
                  key={e.id}
                  item={e}
                  index={i}
                  isOwner={e.creatorUserId === myUserId}
                  expanded={expandedId === e.id}
                  deleting={deletingId === e.id}
                  onToggle={() => {
                    if (expandedId !== e.id) trackView(e.id);
                    setExpandedId((p) => (p === e.id ? null : e.id));
                  }}
                  onContact={() => trackContact(e.id)}
                  onEdit={() => setEditing(e)}
                  onDelete={() => void handleDelete(e.id)}
                  onResolve={() => setResolving(e)}
                  onHelpers={() => setHelpersFor(e)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-muted/40 p-4">
          <h2 className="text-sm font-semibold text-foreground">Before you post</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>For medical emergencies, call 108 first.</li>
            <li>Only post genuine, time-sensitive needs.</li>
            <li>Keep location and contact details accurate.</li>
            <li>Mark resolved once help is received.</li>
          </ul>
        </section>
      </div>

      <CreateEmergencySheet
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o && onCreateRoute) navigate("/emergency", { replace: true });
        }}
        onCreated={() => {
          setScope("feed");
          setStatusFilter("ALL");
          setFilterType("ALL");
          setFilterCity("");
          setSortBy("newest");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      <EditEmergencyDialog
        item={editing}
        saving={editMutation.isPending}
        onClose={() => setEditing(null)}
        onSave={(id, v) => editMutation.mutate({ id, v })}
      />
      <ResolveEmergencyDialog
        item={resolving}
        saving={resolveMutation.isPending}
        onClose={() => setResolving(null)}
        onResolve={(id, v) => resolveMutation.mutate({ id, v })}
      />
      <HelpersDialog item={helpersFor} onClose={() => setHelpersFor(null)} />
      <EmergencyDetailDialog
        id={detailId}
        onClose={() =>
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.delete("emergencyId");
            return next;
          })
        }
      />
    </AppLayout>
  );
}
