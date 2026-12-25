import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Eye,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Siren,
  Trash2,
  User,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { adminEmergencyApi, type EmergencyItem, type EmergencyStatus } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import {
  STATUS_CONFIG,
  TYPE_LABELS,
  bloodGroupFrom,
  isActiveStatus,
  locationString,
  stripBloodLine,
  timeAgo,
  toWhatsAppNumber,
} from "@/components/emergency/emergency-utils";

type Tab = "active" | "resolved";

const fullTime = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const phoneHref = (n: string) => `tel:${n.replace(/\s/g, "")}`;

function StatusChip({ status }: { status: EmergencyStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.OPEN;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold text-foreground", cfg.chip)}>
      <span className={cn("h-2 w-2 rounded-full", cfg.dot)} aria-hidden />
      {cfg.label}
    </span>
  );
}

function TypeChips({ e }: { e: EmergencyItem }) {
  const blood = e.type === "BLOOD" ? bloodGroupFrom(e.description) : null;
  return (
    <>
      <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground">
        {TYPE_LABELS[e.type] ?? e.type}
      </span>
      {blood && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emergency/30 bg-emergency/10 px-2.5 py-1 text-xs font-semibold text-foreground">
          <Droplets className="h-3 w-3 text-emergency" aria-hidden />
          {blood}
        </span>
      )}
    </>
  );
}

function contactsOf(e: EmergencyItem) {
  const cp = e.contactPreferences;
  return {
    phone: cp?.phone?.trim() || null,
    whatsapp: cp?.whatsapp?.trim() || null,
    email: cp?.email?.trim() || null,
  };
}

const iconLink =
  "press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function QuickContacts({ e }: { e: EmergencyItem }) {
  const c = contactsOf(e);
  if (!c.phone && !c.whatsapp) return null;
  return (
    <div className="flex gap-2" onClick={(ev) => ev.stopPropagation()}>
      {c.phone && (
        <a href={phoneHref(c.phone)} className={iconLink} aria-label={`Call ${e.creatorDisplayName ?? "reporter"}`}>
          <Phone className="h-4 w-4" aria-hidden />
        </a>
      )}
      {c.whatsapp && (
        <a href={`https://wa.me/${toWhatsAppNumber(c.whatsapp)}`} className={iconLink} aria-label="Message on WhatsApp">
          <MessageCircle className="h-4 w-4" aria-hidden />
        </a>
      )}
    </div>
  );
}

function StatTile({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Siren; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <div>
        <p className="text-2xl font-bold tabular-nums leading-none text-foreground">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function DetailRow({ icon: Icon, label, children }: { icon: typeof User; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="text-sm text-foreground">{children}</div>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading emergencies" className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full md:block" />
          <Skeleton className="hidden h-11 w-24 rounded-xl md:block" />
        </div>
      ))}
    </div>
  );
}

export default function AdminEmergency() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "emergencies", "all"],
    queryFn: adminEmergencyApi.listAll,
  });

  const [tab, setTab] = useState<Tab>("active");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pendingStatus, setPendingStatus] = useState<EmergencyStatus | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const activeList = useMemo(() => all.filter((e) => isActiveStatus(e.status)), [all]);
  const resolvedList = useMemo(() => all.filter((e) => !isActiveStatus(e.status)), [all]);
  const inProgressCount = useMemo(() => all.filter((e) => e.status === "IN_PROGRESS").length, [all]);
  const resolvedCount = useMemo(() => all.filter((e) => e.status === "RESOLVED" || e.status === "CLOSED").length, [all]);

  const typesPresent = useMemo(() => Array.from(new Set(all.map((e) => e.type))), [all]);

  const rows = useMemo(() => {
    const base = tab === "active" ? activeList : resolvedList;
    const q = search.trim().toLowerCase();
    return base
      .filter((e) => typeFilter === "ALL" || e.type === typeFilter)
      .filter((e) => {
        if (!q) return true;
        return [e.title, e.city, e.area, e.state, e.creatorDisplayName, e.creatorUserId]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [tab, activeList, resolvedList, search, typeFilter]);

  const selected = useMemo(() => all.find((e) => e.id === selectedId) ?? null, [all, selectedId]);
  const filtersActive = !!search.trim() || typeFilter !== "ALL";

  const patchMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: EmergencyStatus }) => adminEmergencyApi.patchStatus(id, status),
    onMutate: ({ status }) => setPendingStatus(status),
    onSuccess: async (_d, { status }) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "emergencies"] });
      toast.success(`Marked as ${STATUS_CONFIG[status].label.toLowerCase()}`);
    },
    onError: (err) => toast.error("Could not update status", { description: friendlyErrorText(err) }),
    onSettled: () => setPendingStatus(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminEmergencyApi.delete(id),
    onSuccess: async () => {
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "emergencies"] });
      toast.success("Emergency deleted");
    },
    onError: (err) => toast.error("Could not delete", { description: friendlyErrorText(err) }),
  });

  const busy = patchMutation.isPending || deleteMutation.isPending;

  const handleDelete = async (e: EmergencyItem) => {
    const ok = await confirm({
      title: "Delete this emergency?",
      description: `"${e.title}" will be removed for everyone and this cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(e.id);
  };

  const setStatus = (e: EmergencyItem, status: EmergencyStatus) => patchMutation.mutate({ id: e.id, status });

  const StatusButton = ({ e, status, label, icon: Icon, variant = "outline" }: {
    e: EmergencyItem;
    status: EmergencyStatus;
    label: string;
    icon: typeof CheckCircle2;
    variant?: "default" | "outline";
  }) => (
    <Button type="button" variant={variant} className="press min-h-[48px] w-full" disabled={busy} onClick={() => setStatus(e, status)}>
      {pendingStatus === status && patchMutation.isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Icon className="h-4 w-4" aria-hidden />
      )}
      {label}
    </Button>
  );

  const renderDetail = (e: EmergencyItem) => {
    const c = contactsOf(e);
    const blood = e.type === "BLOOD" ? bloodGroupFrom(e.description) : null;
    const body = blood ? stripBloodLine(e.description) : e.description;
    const location = locationString(e);
    return (
      <div className="space-y-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusChip status={e.status} />
            <TypeChips e={e} />
          </div>
          <h3 className="text-lg font-semibold leading-snug text-foreground">{e.title}</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{body}</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-border bg-muted/30 p-4">
          <DetailRow icon={User} label="Reported by">
            {e.creatorDisplayName ?? e.creatorUserId}
          </DetailRow>
          {(location || e.landmark) && (
            <DetailRow icon={MapPin} label="Location">
              {location && <p>{location}</p>}
              {e.landmark && <p className="text-muted-foreground">Near {e.landmark}</p>}
              {e.city && e.locationDescription && <p className="text-muted-foreground">{e.locationDescription}</p>}
            </DetailRow>
          )}
          <DetailRow icon={Clock} label="Timeline">
            <p>Reported {fullTime(e.createdAt)}</p>
            {e.updatedAt !== e.createdAt && <p className="text-muted-foreground">Updated {fullTime(e.updatedAt)}</p>}
          </DetailRow>
          <DetailRow icon={Activity} label="Engagement">
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" aria-hidden />{e.viewCount} views</span>
              <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden />{e.contactClickCount} contact taps</span>
              <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden />{e.helperCount} helpers</span>
            </p>
          </DetailRow>
          {e.resolvedByExternal && (
            <DetailRow icon={ShieldCheck} label="Resolved by outside help">
              {e.externalHelperNote || "No note added."}
            </DetailRow>
          )}
        </div>

        {(c.phone || c.whatsapp || c.email) && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-foreground">Contact</h4>
            <div className="grid gap-2">
              {c.phone && (
                <Button asChild variant="outline" className="press min-h-[48px] justify-start">
                  <a href={phoneHref(c.phone)}><Phone className="h-4 w-4" aria-hidden />Call {c.phone}</a>
                </Button>
              )}
              {c.whatsapp && (
                <Button asChild variant="outline" className="press min-h-[48px] justify-start">
                  <a href={`https://wa.me/${toWhatsAppNumber(c.whatsapp)}`}><MessageCircle className="h-4 w-4" aria-hidden />WhatsApp {c.whatsapp}</a>
                </Button>
              )}
              {c.email && (
                <Button asChild variant="outline" className="press min-h-[48px] justify-start">
                  <a href={`mailto:${c.email}`}><Mail className="h-4 w-4" aria-hidden /><span className="truncate">{c.email}</span></a>
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-semibold text-foreground">Actions</h4>
          {isActiveStatus(e.status) ? (
            <>
              <StatusButton e={e} status="RESOLVED" label="Mark resolved" icon={CheckCircle2} variant="default" />
              {e.status !== "IN_PROGRESS" && <StatusButton e={e} status="IN_PROGRESS" label="Mark in progress" icon={Activity} />}
              <StatusButton e={e} status="CLOSED" label="Close request" icon={XCircle} />
            </>
          ) : (
            <StatusButton e={e} status="OPEN" label="Reopen" icon={RotateCcw} variant="default" />
          )}
          <Button
            type="button"
            variant="outline"
            className="press min-h-[48px] w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={busy}
            onClick={() => void handleDelete(e)}
          >
            {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
            Delete emergency
          </Button>
        </div>
      </div>
    );
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "active", label: "Active", count: activeList.length },
    { id: "resolved", label: "Resolved", count: resolvedList.length },
  ];

  return (
    <AdminLayout>
      {confirmDialog}
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emergency/10 text-emergency">
            <Siren className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h1 className="text-2xl font-bold leading-tight text-foreground">Emergency management</h1>
            <p className="mt-1 text-sm text-muted-foreground">Review community help requests, follow up with reporters and close them out.</p>
          </div>
        </header>

        {data && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile label="Active" value={activeList.length} icon={Siren} tone="bg-emergency/10 text-emergency" />
            <StatTile label="In progress" value={inProgressCount} icon={Activity} tone="bg-warning/15 text-foreground" />
            <StatTile label="Resolved" value={resolvedCount} icon={CheckCircle2} tone="bg-success/10 text-success" />
          </div>
        )}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div role="radiogroup" aria-label="Status" className="flex rounded-xl bg-muted p-1 lg:w-72">
            {tabs.map((t) => {
              const on = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "press flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {t.label}
                  {data && <span className="rounded-full bg-muted px-2 text-xs tabular-nums text-foreground">{t.count}</span>}
                </button>
              );
            })}
          </div>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              className="pl-10 pr-11"
              placeholder="Search title, city or requester"
              aria-label="Search emergencies"
              value={search}
              onChange={(ev) => setSearch(ev.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground"
                onClick={() => setSearch("")}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
          {typesPresent.length > 1 && (
            <div className="lg:w-48">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger aria-label="Filter by type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All types</SelectItem>
                  {typesPresent.map((t) => (
                    <SelectItem key={t} value={t}>{TYPE_LABELS[t] ?? t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <section aria-live="polite">
          {isLoading ? (
            <ListSkeleton />
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
          ) : rows.length === 0 ? (
            filtersActive ? (
              <EmptyState
                icon={<Search className="h-8 w-8 text-primary" />}
                title="No matching requests"
                description="Nothing fits this search. Try clearing it."
                action={{ label: "Clear filters", onClick: () => { setSearch(""); setTypeFilter("ALL"); } }}
              />
            ) : (
              <EmptyState
                icon={<ShieldCheck className="h-8 w-8 text-primary" />}
                title={tab === "active" ? "No active emergencies" : "Nothing resolved yet"}
                description={
                  tab === "active"
                    ? "Everything is calm right now. New requests will show up here."
                    : "Requests that are resolved or closed will be listed here."
                }
              />
            )
          ) : (
            <>
              {/* Phones: stacked cards */}
              <ul className="space-y-3 md:hidden">
                {rows.map((e, i) => {
                  const location = locationString(e);
                  return (
                    <li key={e.id} className="rise-in" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                      <div className={cn("rounded-2xl border bg-card p-4 shadow-card", isActiveStatus(e.status) ? "border-emergency/30" : "border-border")}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(e.id)}
                          className="press-sm flex w-full items-start gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="min-w-0 flex-1 space-y-2">
                            <h3 className="text-base font-semibold leading-snug text-foreground">{e.title}</h3>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusChip status={e.status} />
                              <TypeChips e={e} />
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {e.creatorDisplayName ?? e.creatorUserId} · {timeAgo(e.createdAt)}
                            </p>
                            {location && (
                              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                <span className="truncate">{location}</span>
                              </p>
                            )}
                          </div>
                          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        </button>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                          <QuickContacts e={e} />
                          <Button type="button" className="press ml-auto min-h-[44px]" onClick={() => setSelectedId(e.id)}>
                            View details
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* md+: table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-card md:block">
                <div className="max-h-[calc(100dvh-22rem)] min-h-[16rem] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10 bg-muted text-left text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-4 py-3">Request</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3">Location</th>
                        <th scope="col" className="px-4 py-3">Requester</th>
                        <th scope="col" className="px-4 py-3">Reported</th>
                        <th scope="col" className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((e) => (
                        <tr key={e.id} className="cursor-pointer transition-colors hover:bg-muted/50" onClick={() => setSelectedId(e.id)}>
                          <td className="max-w-[18rem] px-4 py-3">
                            <button
                              type="button"
                              className="block w-full truncate text-left font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={(ev) => { ev.stopPropagation(); setSelectedId(e.id); }}
                            >
                              {e.title}
                            </button>
                            <div className="mt-1.5 flex flex-wrap gap-1.5"><TypeChips e={e} /></div>
                          </td>
                          <td className="px-4 py-3"><StatusChip status={e.status} /></td>
                          <td className="max-w-[14rem] truncate px-4 py-3 text-muted-foreground">{locationString(e) ?? "Not given"}</td>
                          <td className="max-w-[12rem] truncate px-4 py-3 text-foreground">{e.creatorDisplayName ?? e.creatorUserId}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{timeAgo(e.createdAt)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <QuickContacts e={e} />
                              <Button type="button" variant="outline" className="press min-h-[44px]" onClick={(ev) => { ev.stopPropagation(); setSelectedId(e.id); }}>
                                View
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <ResponsiveSheet
        open={!!selected}
        onOpenChange={(o) => !o && !busy && setSelectedId(null)}
        title="Emergency details"
        description={selected ? `Request #${selected.id}` : undefined}
      >
        {selected && renderDetail(selected)}
      </ResponsiveSheet>
    </AdminLayout>
  );
}
