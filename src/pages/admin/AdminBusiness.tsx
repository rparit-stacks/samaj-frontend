import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CheckCircle2, XCircle, Ban, Star, StarOff, Trash2, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, StatusChip, AdminListSkeleton, AdminFormSheet, type ChipTone } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminBusinessApi, type BusinessAdminSummaryDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

type Status = BusinessAdminSummaryDto["status"];

function statusConfig(status: Status): { label: string; tone: ChipTone } {
  switch (status) {
    case "APPROVED": return { label: "Approved", tone: "success" };
    case "REJECTED": return { label: "Rejected", tone: "danger" };
    case "BANNED": return { label: "Banned", tone: "neutral" };
    default: return { label: "Pending", tone: "warning" };
  }
}

const actionBtn = "press min-h-11 gap-1.5 sm:min-h-10";

function ListingCard({
  b, busy, onApprove, onRejectClick, onBan, onToggleFeatured, onDelete,
}: {
  b: BusinessAdminSummaryDto;
  busy: boolean;
  onApprove: () => void;
  onRejectClick: () => void;
  onBan: () => void;
  onToggleFeatured: () => void;
  onDelete: () => void;
}) {
  const cfg = statusConfig(b.status);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold text-foreground">{b.name}</p>
              {b.featured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                  <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
                </span>
              )}
            </div>
            {b.category && <p className="mt-0.5 text-sm text-muted-foreground">{b.category}</p>}
            {b.city && (
              <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {b.city}
              </p>
            )}
          </div>
          <StatusChip label={cfg.label} tone={cfg.tone} className="shrink-0" />
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {(b.ownerName || b.ownerEmail || "?").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{b.ownerName || "Unnamed owner"}</p>
            {b.ownerEmail && <p className="truncate text-xs text-muted-foreground">{b.ownerEmail}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border/60 p-3">
        {(b.status === "PENDING" || b.status === "REJECTED") && (
          <Button size="sm" variant="outline" className={`${actionBtn} border-success/40 text-success`} onClick={onApprove} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Approve
          </Button>
        )}
        {b.status === "PENDING" && (
          <Button size="sm" variant="outline" className={`${actionBtn} border-destructive/40 text-destructive`} onClick={onRejectClick} disabled={busy}>
            <XCircle className="h-4 w-4" aria-hidden /> Reject
          </Button>
        )}
        {b.status === "APPROVED" && (
          <>
            <Button size="sm" variant="outline" className={actionBtn} onClick={onToggleFeatured} disabled={busy}>
              {b.featured ? <StarOff className="h-4 w-4" aria-hidden /> : <Star className="h-4 w-4" aria-hidden />}
              {b.featured ? "Unfeature" : "Feature"}
            </Button>
            <Button size="sm" variant="outline" className={actionBtn} onClick={onBan} disabled={busy}>
              <Ban className="h-4 w-4" aria-hidden /> Ban
            </Button>
          </>
        )}
        <Button size="sm" variant="outline" className={`${actionBtn} ml-auto text-destructive`} onClick={onDelete} disabled={busy}>
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </Button>
      </div>
    </div>
  );
}

export default function AdminBusiness() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const q = useQuery({
    queryKey: ["admin", "business", page, statusFilter],
    queryFn: () => adminBusinessApi.list({ status: statusFilter, page, size: 20 }),
  });
  const data = q.data;

  const filtered = (data?.content ?? []).filter((b) => {
    const s = search.trim().toLowerCase();
    if (!s) return true;
    return (
      b.name?.toLowerCase().includes(s) ||
      b.ownerName?.toLowerCase().includes(s) ||
      b.ownerEmail?.toLowerCase().includes(s) ||
      b.city?.toLowerCase().includes(s)
    );
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "business"] });
  const onError = (err: unknown) => toast.error(friendlyErrorText(err));

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminBusinessApi.approve(id),
    onSuccess: () => { toast.success("Listing approved"); invalidate(); },
    onError,
  });
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminBusinessApi.reject(id, reason),
    onSuccess: () => { toast.success("Listing rejected"); setRejectTarget(null); setRejectReason(""); invalidate(); },
    onError,
  });
  const banMutation = useMutation({
    mutationFn: (id: string) => adminBusinessApi.ban(id),
    onSuccess: () => { toast.success("Listing banned"); invalidate(); },
    onError,
  });
  const featuredMutation = useMutation({
    mutationFn: (id: string) => adminBusinessApi.toggleFeatured(id),
    onSuccess: () => { toast.success("Featured status updated"); invalidate(); },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminBusinessApi.delete(id),
    onSuccess: () => { toast.success("Listing deleted"); invalidate(); },
    onError,
  });

  const busy = approveMutation.isPending || banMutation.isPending || featuredMutation.isPending || deleteMutation.isPending;
  const totalPages = data?.totalPages ?? 1;
  const pendingOnPage = (data?.content ?? []).filter((b) => b.status === "PENDING").length;
  const filtersActive = !!search || statusFilter !== "ALL";

  const askBan = async (b: BusinessAdminSummaryDto) => {
    if (await confirm({ title: `Ban "${b.name}"?`, description: "This suspends the listing and notifies the owner of a policy violation.", confirmLabel: "Ban listing", destructive: true })) {
      banMutation.mutate(b.id);
    }
  };
  const askDelete = async (b: BusinessAdminSummaryDto) => {
    if (await confirm({ title: `Delete "${b.name}"?`, description: "This permanently deletes the listing. It cannot be undone.", confirmLabel: "Delete", destructive: true })) {
      deleteMutation.mutate(b.id);
    }
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Business directory"
        description={`Review and manage community business listings${pendingOnPage > 0 ? ` · ${pendingOnPage} pending on this page` : ""}`}
      />

      <AdminFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search name, owner, city">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
            <SelectItem value="BANNED">Banned</SelectItem>
          </SelectContent>
        </Select>
      </AdminFilterBar>

      {q.isLoading ? (
        <AdminListSkeleton rows={5} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-8 w-8 text-primary" />}
          title="No listings found"
          description={filtersActive ? "No listings match your search or filter." : "Business listings submitted by members will appear here for review."}
          action={filtersActive ? { label: "Clear filters", onClick: () => { setSearch(""); setStatusFilter("ALL"); setPage(0); } } : undefined}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((b, i) => (
            <div key={b.id} className="rise-in" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <ListingCard
                b={b}
                busy={busy}
                onApprove={() => approveMutation.mutate(b.id)}
                onRejectClick={() => { setRejectTarget(b.id); setRejectReason(""); }}
                onBan={() => askBan(b)}
                onToggleFeatured={() => featuredMutation.mutate(b.id)}
                onDelete={() => askDelete(b)}
              />
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && !q.isLoading && !q.isError && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Page {page + 1} of {totalPages} · {data?.totalElements ?? 0} total</p>
          <div className="flex gap-2">
            <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Previous page" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <AdminFormSheet
        open={!!rejectTarget}
        onOpenChange={(o) => { if (!o) setRejectTarget(null); }}
        title="Reject listing"
        description="The reason is shown to the business owner."
        submitLabel="Reject listing"
        saving={rejectMutation.isPending}
        dirty={!!rejectReason.trim()}
        submitDisabled={!rejectReason.trim()}
        onSubmit={() => rejectTarget && rejectMutation.mutate({ id: rejectTarget, reason: rejectReason.trim() })}
      >
        <div className="space-y-2">
          <Label htmlFor="reject-reason">Reason</Label>
          <Textarea
            id="reject-reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Missing contact information"
            rows={4}
            maxLength={500}
          />
          <p className="text-sm text-muted-foreground">{rejectReason.length}/500 characters</p>
        </div>
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}
