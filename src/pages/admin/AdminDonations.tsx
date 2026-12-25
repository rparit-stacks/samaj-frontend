import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IndianRupee, Users, TrendingUp, CheckCircle2, XCircle, Clock, ChevronLeft, ChevronRight, HeartHandshake } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, StatusChip, AdminListSkeleton, AdminStatsSkeleton, type ChipTone } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminDonationApi, type DonationItemDto } from "@/lib/api";

function formatRupees(paise: number): string {
  return "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const STATUS: Record<DonationItemDto["status"], { label: string; tone: ChipTone }> = {
  SUCCESS: { label: "Success", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  PENDING: { label: "Pending", tone: "warning" },
} as Record<DonationItemDto["status"], { label: string; tone: ChipTone }>;

function DonationStatus({ status }: { status: DonationItemDto["status"] }) {
  const s = STATUS[status] ?? STATUS.PENDING;
  return <StatusChip label={s.label} tone={s.tone} />;
}

function StatTile({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number | undefined }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-xl font-bold text-foreground">{value ?? "—"}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

export default function AdminDonations() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const statsQ = useQuery({ queryKey: ["admin", "donations", "stats"], queryFn: adminDonationApi.stats });
  const listQ = useQuery({
    queryKey: ["admin", "donations", "list", page, statusFilter],
    queryFn: () => adminDonationApi.list({ page, size: 20, status: statusFilter === "ALL" ? undefined : statusFilter }),
  });
  const stats = statsQ.data;
  const donations = listQ.data;

  const filtered = (donations?.content ?? []).filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.userName?.toLowerCase().includes(q) ||
      d.razorpayOrderId?.toLowerCase().includes(q) ||
      d.razorpayPaymentId?.toLowerCase().includes(q) ||
      d.notes?.toLowerCase().includes(q)
    );
  });
  const totalPages = donations?.totalPages ?? 1;

  return (
    <AdminLayout>
      <AdminPageHeader title="Donations" description="Track all community donations" />

      <section aria-label="Donation summary" className="mb-6">
        {statsQ.isLoading ? (
          <AdminStatsSkeleton count={6} />
        ) : statsQ.isError ? (
          <ErrorState compact error={statsQ.error} onRetry={() => statsQ.refetch()} retrying={statsQ.isRefetching} />
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatTile icon={IndianRupee} label="Total raised" value={stats ? formatRupees(stats.totalSuccessAmountPaise) : undefined} />
            <StatTile icon={TrendingUp} label="Last 30 days" value={stats ? formatRupees(stats.thisMonthSuccessAmountPaise) : undefined} />
            <StatTile icon={Users} label="Total donors" value={stats?.totalDonors} />
            <StatTile icon={CheckCircle2} label="Successful" value={stats?.successCount} />
            <StatTile icon={XCircle} label="Failed" value={stats?.failedCount} />
            <StatTile icon={Clock} label="Pending" value={stats?.pendingCount} />
          </div>
        )}
      </section>

      <AdminFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search by name, order ID, payment ID">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="SUCCESS">Success</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
          </SelectContent>
        </Select>
      </AdminFilterBar>

      {listQ.isLoading ? (
        <AdminListSkeleton rows={6} />
      ) : listQ.isError ? (
        <ErrorState error={listQ.error} onRetry={() => listQ.refetch()} retrying={listQ.isRefetching} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake className="h-8 w-8 text-primary" />}
          title="No donations found"
          description={search || statusFilter !== "ALL" ? "No donations match your search or filter." : "Donations will appear here once members start giving."}
          action={search || statusFilter !== "ALL" ? { label: "Clear filters", onClick: () => { setSearch(""); setStatusFilter("ALL"); setPage(0); } } : undefined}
        />
      ) : (
        <>
          {/* Phones: stacked cards */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((d) => (
              <li key={d.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{d.userName || "Anonymous donor"}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(d.createdAt)}</p>
                  </div>
                  <p className="shrink-0 text-lg font-bold text-foreground">{formatRupees(d.amountPaise)}</p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <DonationStatus status={d.status} />
                  {d.razorpayOrderId && <span className="truncate font-mono text-xs text-muted-foreground">{d.razorpayOrderId.substring(0, 18)}…</span>}
                </div>
                {d.notes && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{d.notes}</p>}
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Donor</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Order ID</TableHead>
                  <TableHead className="hidden lg:table-cell">Message</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.userName || "Anonymous donor"}</TableCell>
                    <TableCell className="font-semibold">{formatRupees(d.amountPaise)}</TableCell>
                    <TableCell><DonationStatus status={d.status} /></TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{d.razorpayOrderId ? d.razorpayOrderId.substring(0, 20) + "…" : "—"}</TableCell>
                    <TableCell className="hidden max-w-[200px] truncate text-sm text-muted-foreground lg:table-cell">{d.notes || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(d.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Page {page + 1} of {totalPages} · {donations?.totalElements ?? 0} total</p>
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
        </>
      )}
    </AdminLayout>
  );
}
