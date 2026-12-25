import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { DonationItemDto } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CopyButton } from "./CopyValue";

export function formatAmount(paise: number): string {
  return "₹" + (paise / 100).toLocaleString("en-IN");
}

const STATUS = {
  SUCCESS: { label: "Successful", icon: CheckCircle2, tone: "bg-success/15 text-success" },
  FAILED: { label: "Failed", icon: XCircle, tone: "bg-destructive/10 text-destructive" },
  PENDING: { label: "Pending", icon: Clock, tone: "bg-warning/20 text-warning-foreground" },
} as const;

export function DonationHistorySkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center justify-between rounded-xl border border-border/70 p-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function DonationRow({ d }: { d: DonationItemDto }) {
  const s = STATUS[d.status] ?? STATUS.PENDING;
  const Icon = s.icon;
  const date = d.createdAt
    ? new Date(d.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "";
  return (
    <li className="rounded-xl border border-border/70 bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight">{formatAmount(d.amountPaise)}</p>
          {date && <p className="mt-0.5 text-sm text-muted-foreground">{date}</p>}
        </div>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", s.tone)}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {s.label}
        </span>
      </div>
      {d.notes && <p className="mt-2 text-sm text-foreground/80 break-words">{d.notes}</p>}
      {d.razorpayPaymentId && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-muted/60 pl-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Payment ID</p>
            <p className="truncate text-sm font-medium">{d.razorpayPaymentId}</p>
          </div>
          <CopyButton value={d.razorpayPaymentId} label="payment ID" />
        </div>
      )}
    </li>
  );
}
