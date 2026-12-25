import { useState, type CSSProperties, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { Link } from "react-router-dom";
import { Building2, ChevronRight, Clock, IndianRupee, Loader2, MapPin, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { JobSummaryDto } from "@/lib/api";
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  jobDeadlineLabel,
  jobSalaryLabel,
  jobTypeLabel,
} from "@/lib/jobConstants";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Helpers (all derived from real API fields)                          */
/* ------------------------------------------------------------------ */

export const NEW_JOB_DAYS = 3;

export function companyInitials(name: string | null | undefined): string {
  const parts = (name ?? "").split(/\s+/).filter(Boolean);
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "J";
}

export function jobAgeDays(createdAt: string | null | undefined): number | null {
  if (!createdAt) return null;
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}

export function isNewJob(createdAt: string | null | undefined): boolean {
  const d = jobAgeDays(createdAt);
  return d !== null && d < NEW_JOB_DAYS;
}

export function jobPostedLabel(createdAt: string | null | undefined): string | null {
  if (!createdAt) return null;
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return null;
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

const stagger = (i: number) => ({ "--i": Math.min(i, 8) }) as CSSProperties;

/** Company tile: initials on a soft primary tint (the API has no logo field). */
export function CompanyTile({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl bg-primary/10 font-semibold tracking-wide text-primary",
        size === "lg" ? "h-16 w-16 text-xl" : "h-12 w-12 text-base",
      )}
    >
      {companyInitials(name)}
    </div>
  );
}

export function Chip({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" | "success" | "secondary" | "destructive" }) {
  const tones = {
    muted: "bg-muted text-foreground/80",
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    secondary: "bg-secondary/20 text-secondary-foreground",
    destructive: "bg-destructive/10 text-destructive",
  } as const;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Card + skeleton                                                     */
/* ------------------------------------------------------------------ */

export function BrowseJobCard({ job, index = 0 }: { job: JobSummaryDto; index?: number }) {
  const salary = jobSalaryLabel(job.salaryMin, job.salaryMax);
  const dl = jobDeadlineLabel(job.deadline);
  const posted = jobPostedLabel(job.createdAt);
  const fresh = isNewJob(job.createdAt);

  return (
    <Link
      to={`/jobs/${job.id}`}
      style={stagger(index)}
      className="press-sm rise-in flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CompanyTile name={job.company} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug">{job.title}</h3>
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-foreground/80">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{job.company}</span>
        </p>
        {job.location && (
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{job.location}</span>
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {fresh && <Chip tone="success">New</Chip>}
          {job.featured && (
            <Chip tone="secondary">
              <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
            </Chip>
          )}
          {job.jobType && <Chip tone="primary">{jobTypeLabel(job.jobType)}</Chip>}
          {job.category && <Chip>{job.category}</Chip>}
          {salary && (
            <Chip tone="success">
              <IndianRupee className="h-3 w-3" aria-hidden />
              {salary.replace("₹", "")}
            </Chip>
          )}
        </div>

        {(posted || dl) && (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
            <span>{posted ? `Posted ${posted}` : ""}</span>
            {dl && (
              <span className={cn("inline-flex items-center gap-1 font-medium", dl.urgent && "text-destructive")}>
                <Clock className="h-3.5 w-3.5" aria-hidden />
                {dl.text}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

export function BrowseJobSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading jobs">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3.5 w-2/5" />
            <div className="flex gap-1.5 pt-1">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-1 h-px w-full" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadMoreRow({ loading }: { loading: boolean }) {
  return (
    <div className="flex h-16 items-center justify-center" role="status" aria-live="polite">
      {loading && <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading more jobs" />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

export type JobFilters = { jobType: string; category: string };
export const defaultJobFilters: JobFilters = { jobType: "", category: "" };

export interface JobFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilterChips({ chips, onClearAll }: { chips: JobFilterChip[]; onClearAll?: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:-mx-6 md:px-6" role="group" aria-label="Active filters">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.onRemove}
          aria-label={`Remove filter ${c.label}`}
          className="press inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 pl-3.5 pr-2.5 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {c.label}
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      ))}
      {onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className="press inline-flex min-h-[40px] shrink-0 items-center rounded-full px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

function OptionGrid({
  labelId,
  options,
  value,
  onChange,
}: {
  labelId: string;
  options: readonly { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value || "all"}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "press min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-foreground/80 active:bg-muted",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

interface JobFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: JobFilters;
  setDraft: Dispatch<SetStateAction<JobFilters>>;
  onApply: () => void;
  onReset: () => void;
}

export function JobFilterSheet({ open, onOpenChange, draft, setDraft, onApply, onReset }: JobFilterSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-3xl px-5 pb-safe-bottom pt-6">
        <div className="mx-auto w-full max-w-lg">
          <SheetHeader className="text-left">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow the jobs you see.</SheetDescription>
          </SheetHeader>

          <div className="mt-5 space-y-6">
            <div className="space-y-3">
              <Label id="jf-type">Job type</Label>
              <OptionGrid
                labelId="jf-type"
                options={JOB_TYPES}
                value={draft.jobType}
                onChange={(v) => setDraft((d) => ({ ...d, jobType: v }))}
              />
            </div>
            <div className="space-y-3">
              <Label id="jf-category">Category</Label>
              <OptionGrid
                labelId="jf-category"
                options={JOB_CATEGORIES}
                value={draft.category}
                onChange={(v) => setDraft((d) => ({ ...d, category: v }))}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 pb-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="press min-h-12" onClick={onReset}>
              Reset
            </Button>
            <Button type="button" className="press min-h-12" onClick={onApply}>
              Show jobs
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One-tap job type row under the search bar (mirrors the sheet's job type filter). */
export function QuickTypeRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:-mx-6 md:px-6" role="radiogroup" aria-label="Job type">
      {JOB_TYPES.map((t) => {
        const selected = value === t.value;
        return (
          <button
            key={t.value || "all"}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(t.value)}
            className={cn(
              "press inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground/80 active:bg-muted",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* Re-exported so the pages need a single import for a tiny convenience hook */
export function useSheetDraft<T>(applied: T) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<T>(applied);
  const openSheet = () => {
    setDraft(applied);
    setOpen(true);
  };
  return { open, setOpen, draft, setDraft, openSheet };
}
