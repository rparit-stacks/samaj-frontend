import { AlertCircle, CheckCircle2, Clock, XCircle, type LucideIcon } from "lucide-react";
import type { SuggestionStatus } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

export const SUGGESTION_CATEGORIES = [
  { id: "general", label: "General" },
  { id: "events", label: "Events" },
  { id: "facilities", label: "Facilities" },
  { id: "website", label: "Website/App" },
  { id: "community", label: "Community Services" },
];

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 8000;

export const STATUS_FILTERS: { id: SuggestionStatus | "ALL"; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "PENDING", label: "Pending" },
  { id: "UNDER_REVIEW", label: "Under review" },
  { id: "ACCEPTED", label: "Accepted" },
  { id: "REJECTED", label: "Rejected" },
];

const STATUS_UI: Record<SuggestionStatus, { label: string; icon: LucideIcon; tone: string }> = {
  PENDING: { label: "Pending", icon: Clock, tone: "bg-muted text-muted-foreground" },
  UNDER_REVIEW: { label: "Under review", icon: AlertCircle, tone: "bg-warning/15 text-warning-foreground" },
  ACCEPTED: { label: "Accepted", icon: CheckCircle2, tone: "bg-success/15 text-success" },
  REJECTED: { label: "Rejected", icon: XCircle, tone: "bg-destructive/10 text-destructive" },
};

export function suggestionStatusUi(status: string) {
  return (
    STATUS_UI[status as SuggestionStatus] ?? { label: status, icon: AlertCircle, tone: "bg-muted text-muted-foreground" }
  );
}

export function formatSuggestionDate(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function SuggestionListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border/70 bg-card p-4 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}
