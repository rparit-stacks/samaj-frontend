import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Heart, Loader2, ShieldCheck, ShieldOff, SlidersHorizontal, Users, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminStatsSkeleton, StatusChip, type ChipTone } from "@/components/admin/kit";
import { MatrimonyAdminNav, MatrimonyPager } from "@/components/admin/MatrimonyAdminNav";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import { ImageLightbox } from "@/components/ImageLightbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminMatrimonyApi, type AdminMatrimonyProfileDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

/** Radix Select forbids `value=""`; use this for "no filter" options. */
const FILTER_ALL = "__all__";

function formatDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function calculateAge(dob?: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

const statusTone = (s?: string): ChipTone => {
  switch (s?.toUpperCase()) {
    case "ACTIVE": return "success";
    case "DRAFT": return "warning";
    case "PAUSED": return "danger";
    default: return "neutral";
  }
};
const titleCase = (s?: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : "");

function FilterSelect({ label, value, onChange, children, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; placeholder: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{value}</p>
    </div>
  );
}

export default function AdminMatrimonyProfiles() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(FILTER_ALL);
  const [genderFilter, setGenderFilter] = useState(FILTER_ALL);
  const [verifiedFilter, setVerifiedFilter] = useState(FILTER_ALL);
  const [visibleFilter, setVisibleFilter] = useState(FILTER_ALL);
  const [showFilters, setShowFilters] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const activeFilterCount = [statusFilter, genderFilter, verifiedFilter, visibleFilter].filter((v) => v !== FILTER_ALL).length;
  const resetFilters = () => {
    setSearchQuery(""); setStatusFilter(FILTER_ALL); setGenderFilter(FILTER_ALL);
    setVerifiedFilter(FILTER_ALL); setVisibleFilter(FILTER_ALL); setPage(0);
  };

  const profilesQ = useQuery({
    queryKey: ["admin", "matrimony", "profiles", page, searchQuery, statusFilter, genderFilter, verifiedFilter, visibleFilter],
    queryFn: () =>
      adminMatrimonyApi.listProfiles({
        page,
        size: 20,
        q: searchQuery || undefined,
        status: statusFilter === FILTER_ALL ? undefined : statusFilter,
        gender: genderFilter === FILTER_ALL ? undefined : genderFilter,
        verified: verifiedFilter === "verified" ? true : verifiedFilter === "unverified" ? false : undefined,
        visibleInSearch: visibleFilter === "visible" ? true : visibleFilter === "hidden" ? false : undefined,
      }),
  });
  const profiles = profilesQ.data;

  // Platform-wide totals (the list only holds one page, so counting it would be misleading).
  const analyticsQ = useQuery({
    queryKey: ["admin", "matrimony", "analytics"],
    queryFn: () => adminMatrimonyApi.getAnalytics(),
  });

  const verifyMutation = useMutation({
    mutationFn: (profileId: string) => adminMatrimonyApi.verifyProfile(profileId),
    onMutate: (id) => setActingId(id),
    onSettled: () => setActingId(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "matrimony", "profiles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "matrimony", "analytics"] });
      toast.success("Verification updated");
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const visibilityMutation = useMutation({
    mutationFn: (profileId: string) => adminMatrimonyApi.toggleVisibility(profileId),
    onMutate: (id) => setActingId(id),
    onSettled: () => setActingId(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "matrimony", "profiles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "matrimony", "analytics"] });
      toast.success("Visibility updated");
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const detailQ = useQuery({
    queryKey: ["admin", "matrimony", "profile", detailId],
    queryFn: () => adminMatrimonyApi.getProfile(detailId as string),
    enabled: !!detailId,
  });
  const detail = detailQ.data;

  const toggleVerify = async (p: AdminMatrimonyProfileDto) => {
    if (p.verified) {
      const ok = await confirm({
        title: "Remove verification?",
        description: `${p.displayName} will no longer show the verified badge.`,
        confirmLabel: "Unverify",
        destructive: true,
      });
      if (!ok) return;
    }
    verifyMutation.mutate(p.id);
  };

  const toggleVisibility = async (p: AdminMatrimonyProfileDto) => {
    if (p.visibleInSearch) {
      const ok = await confirm({
        title: "Hide from search?",
        description: `${p.displayName} will not appear in matrimony search until shown again.`,
        confirmLabel: "Hide",
        destructive: true,
      });
      if (!ok) return;
    }
    visibilityMutation.mutate(p.id);
  };

  const a = analyticsQ.data;
  const list = profiles?.content ?? [];
  const hasFilters = !!searchQuery || activeFilterCount > 0;

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Matrimony"
        description="Review, verify and moderate matrimony profiles."
      />
      <MatrimonyAdminNav />

      {analyticsQ.isLoading ? (
        <div className="mb-5"><AdminStatsSkeleton count={3} /></div>
      ) : a ? (
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard title="Total profiles" value={a.totalProfiles.toLocaleString()} icon={Users} />
          <StatCard title="Verified" value={a.verifiedProfiles.toLocaleString()} icon={ShieldCheck} />
          <StatCard title="Active" value={a.activeProfiles.toLocaleString()} icon={Heart} />
        </div>
      ) : null}

      <AdminFilterBar search={searchQuery} onSearchChange={(v) => { setSearchQuery(v); setPage(0); }} searchPlaceholder="Search by name or email">
        <Button
          type="button"
          variant="outline"
          className="press min-h-11"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((s) => !s)}
        >
          <SlidersHorizontal className="mr-2 h-4 w-4" aria-hidden />
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </Button>
      </AdminFilterBar>

      {showFilters && (
        <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-4 lg:grid-cols-4">
          <FilterSelect label="Status" placeholder="All statuses" value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(0); }}>
            <SelectItem value={FILTER_ALL}>All statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="DRAFT">Draft</SelectItem>
            <SelectItem value="PAUSED">Paused</SelectItem>
          </FilterSelect>
          <FilterSelect label="Gender" placeholder="All genders" value={genderFilter} onChange={(v) => { setGenderFilter(v); setPage(0); }}>
            <SelectItem value={FILTER_ALL}>All genders</SelectItem>
            <SelectItem value="MALE">Male</SelectItem>
            <SelectItem value="FEMALE">Female</SelectItem>
          </FilterSelect>
          <FilterSelect label="Verification" placeholder="All" value={verifiedFilter} onChange={(v) => { setVerifiedFilter(v); setPage(0); }}>
            <SelectItem value={FILTER_ALL}>All</SelectItem>
            <SelectItem value="verified">Verified</SelectItem>
            <SelectItem value="unverified">Unverified</SelectItem>
          </FilterSelect>
          <FilterSelect label="Visibility" placeholder="All" value={visibleFilter} onChange={(v) => { setVisibleFilter(v); setPage(0); }}>
            <SelectItem value={FILTER_ALL}>All</SelectItem>
            <SelectItem value="visible">Visible in search</SelectItem>
            <SelectItem value="hidden">Hidden</SelectItem>
          </FilterSelect>
        </div>
      )}

      {profilesQ.isLoading ? (
        <AdminListSkeleton rows={6} />
      ) : profilesQ.isError ? (
        <ErrorState error={profilesQ.error} onRetry={() => profilesQ.refetch()} retrying={profilesQ.isRefetching} />
      ) : list.length === 0 ? (
        <EmptyState
          icon="heart"
          title={hasFilters ? "No profiles match" : "No matrimony profiles yet"}
          description={hasFilters ? "Try different search words or clear the filters." : "Profiles appear here once members create them."}
          action={hasFilters ? { label: "Clear filters", onClick: resetFilters } : undefined}
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{profiles?.totalElements ?? list.length} profiles</p>
          <ul className="space-y-3">
            {list.map((p, i) => {
              const busy = actingId === p.id;
              const meta = [p.age ? `${p.age} yrs` : "", titleCase(p.gender), [p.city, p.state].filter(Boolean).join(", ")].filter(Boolean);
              return (
                <li key={p.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" onClick={() => setDetailId(p.id)} className="press min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <p className="flex items-center gap-1.5 truncate text-base font-semibold text-foreground">
                        <span className="truncate">{p.displayName}</span>
                        {p.verified && <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-label="Verified" />}
                      </p>
                      {meta.length > 0 && <p className="mt-0.5 text-sm text-muted-foreground">{meta.join(" · ")}</p>}
                      {p.ownerEmail && <p className="truncate text-sm text-muted-foreground">{p.ownerEmail}</p>}
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusChip label={titleCase(p.profileStatus) || "Unknown"} tone={statusTone(p.profileStatus)} />
                      {!p.visibleInSearch && <StatusChip label="Hidden" tone="neutral" />}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Button variant="outline" className="press min-h-11 px-2" onClick={() => setDetailId(p.id)}>
                      Details
                    </Button>
                    <Button variant="outline" className="press min-h-11 px-2" disabled={busy} onClick={() => toggleVerify(p)}>
                      {busy && verifyMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : p.verified ? <ShieldOff className="mr-1 h-4 w-4" aria-hidden /> : <ShieldCheck className="mr-1 h-4 w-4" aria-hidden />}
                      {p.verified ? "Unverify" : "Verify"}
                    </Button>
                    <Button variant="outline" className="press min-h-11 px-2" disabled={busy} onClick={() => toggleVisibility(p)}>
                      {busy && visibilityMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : p.visibleInSearch ? <EyeOff className="mr-1 h-4 w-4" aria-hidden /> : <Eye className="mr-1 h-4 w-4" aria-hidden />}
                      {p.visibleInSearch ? "Hide" : "Show"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          <MatrimonyPager page={page} totalPages={profiles?.totalPages} onChange={setPage} />
        </>
      )}

      <ResponsiveSheet open={!!detailId} onOpenChange={(o) => { if (!o) { setDetailId(null); setLightbox(null); } }} title="Profile details">
        {detailQ.isLoading ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-1/2" />
            <div className="grid grid-cols-2 gap-3"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
            <div className="grid grid-cols-3 gap-2"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
          </div>
        ) : detailQ.isError ? (
          <ErrorState compact error={detailQ.error} onRetry={() => detailQ.refetch()} retrying={detailQ.isRefetching} />
        ) : detail ? (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-foreground">{detail.displayName}</h3>
              <p className="text-sm text-muted-foreground">{detail.ownerEmail}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusChip label={titleCase(detail.profileStatus) || "Unknown"} tone={statusTone(detail.profileStatus)} />
                <StatusChip label={detail.verified ? "Verified" : "Not verified"} tone={detail.verified ? "info" : "neutral"} />
                <StatusChip label={detail.visibleInSearch ? "Visible in search" : "Hidden from search"} tone={detail.visibleInSearch ? "success" : "neutral"} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-border bg-card p-4">
              <Fact label="Gender" value={titleCase(detail.gender)} />
              <Fact label="Age" value={calculateAge(detail.dateOfBirth) !== null ? `${calculateAge(detail.dateOfBirth)} years` : undefined} />
              <Fact label="Height" value={detail.heightCm ? `${detail.heightCm} cm` : undefined} />
              <Fact label="Weight" value={detail.weightKg ? `${detail.weightKg} kg` : undefined} />
              <Fact label="Location" value={[detail.city, detail.state, detail.country].filter(Boolean).join(", ")} />
              <Fact label="Profile completion" value={detail.completionPercent !== undefined ? `${detail.completionPercent}%` : undefined} />
              <Fact label="Created" value={formatDate(detail.createdAt)} />
              <Fact label="Last active" value={formatDate(detail.lastActiveAt)} />
            </div>
            {detail.bio && (
              <section>
                <h4 className="mb-1 text-sm font-semibold text-foreground">Bio</h4>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{detail.bio}</p>
              </section>
            )}
            {(detail.hobbies?.length ?? 0) > 0 && (
              <section>
                <h4 className="mb-2 text-sm font-semibold text-foreground">Hobbies</h4>
                <div className="flex flex-wrap gap-2">
                  {detail.hobbies.map((h, i) => <Badge key={i} variant="secondary">{h}</Badge>)}
                </div>
              </section>
            )}
            {(detail.photoUrls?.length ?? 0) > 0 ? (
              <section>
                <h4 className="mb-2 text-sm font-semibold text-foreground">Photos ({detail.photoUrls.length})</h4>
                <div className="grid grid-cols-3 gap-2">
                  {detail.photoUrls.map((url, i) => (
                    <button key={i} type="button" onClick={() => setLightbox(i)} aria-label={`Open photo ${i + 1} full screen`} className="press aspect-square overflow-hidden rounded-xl border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <img src={url} alt={`${detail.displayName} photo ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><ImageIcon className="h-4 w-4" aria-hidden /> No photos uploaded.</p>
            )}
          </div>
        ) : null}
      </ResponsiveSheet>
      <ImageLightbox
        images={(detail?.photoUrls ?? []).map((url, i) => ({ url, alt: `${detail?.displayName ?? "Profile"} photo ${i + 1}` }))}
        startIndex={lightbox ?? 0}
        open={lightbox !== null}
        onClose={() => setLightbox(null)}
      />
      {confirmDialog}
    </AdminLayout>
  );
}
