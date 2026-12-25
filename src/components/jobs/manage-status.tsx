import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { JobSummaryDto } from "@/lib/api";
import { CheckCircle2, Clock3, Hourglass, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Status values the API returns, plus "EXPIRED" which is derived from an approved job whose deadline has passed. */
export type ManageStatus = JobSummaryDto["status"] | "EXPIRED";

export function deriveManageStatus(status: JobSummaryDto["status"], deadline: string | null): ManageStatus {
  if (status === "APPROVED" && deadline) {
    const t = new Date(deadline).getTime();
    if (!Number.isNaN(t) && t < Date.now()) return "EXPIRED";
  }
  return status;
}

export const MANAGE_STATUS_META: Record<ManageStatus, { label: string; tone: string; icon: LucideIcon }> = {
  PENDING: { label: "Pending review", tone: "bg-warning/15 text-foreground", icon: Hourglass },
  APPROVED: { label: "Approved", tone: "bg-success/10 text-success", icon: CheckCircle2 },
  REJECTED: { label: "Rejected", tone: "bg-destructive/10 text-destructive", icon: XCircle },
  EXPIRED: { label: "Expired", tone: "bg-muted text-muted-foreground", icon: Clock3 },
};

export function ManageStatusChip({ status, className }: { status: ManageStatus; className?: string }) {
  const m = MANAGE_STATUS_META[status];
  const Icon = m.icon;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", m.tone, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {m.label}
    </span>
  );
}

export function formatManageDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function ManageListSkeleton() {
  return (
    <ul className="space-y-4" role="status" aria-label="Loading your job posts">
      {[0, 1, 2].map((i) => (
        <li key={i} className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <div className="flex items-start gap-3">
            <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-2/3" />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ManageDetailSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading job">
      <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-7 w-20 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function ManageFormSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading form">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-5 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-44" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
