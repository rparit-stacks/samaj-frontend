import { Bell, Bookmark, FileText, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ExamDto } from "@/lib/api";
import { DEADLINE_TONE, deadlineOf, formatDate, parseDay, typeLabel } from "./exam-utils";

export function DeadlineChip({ exam, className }: { exam: Pick<ExamDto, "lastDate" | "expired">; className?: string }) {
  const d = deadlineOf(exam);
  if (!d) return null;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", DEADLINE_TONE[d.tone], className)}>
      {d.label}
    </span>
  );
}

export function PdfChip({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
      <FileText className="h-3.5 w-3.5" aria-hidden />
      {count > 1 ? `${count} PDFs` : "PDF"}
    </span>
  );
}

export function TypeChip({ type }: { type: string }) {
  return (
    <span className="inline-flex max-w-[10rem] items-center truncate rounded-full bg-accent/15 px-2.5 py-1 text-xs font-medium text-foreground">
      {typeLabel(type)}
    </span>
  );
}

/** Small day + month tile with a caption underneath, e.g. "Last date" or "Exam". */
export function ExamDateTile({ iso, caption, emphasis }: { iso: string | null; caption: string; emphasis?: boolean }) {
  const d = parseDay(iso);
  if (!d) return null;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        aria-hidden
        className={cn(
          "flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl",
          emphasis ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
        )}
      >
        <span className="text-[10px] font-semibold uppercase leading-none tracking-wide">
          {d.toLocaleDateString("en-US", { month: "short" })}
        </span>
        <span className="text-lg font-bold leading-tight">{d.getDate()}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{caption}</p>
        <p className="truncate text-sm font-medium text-foreground">{formatDate(iso)}</p>
      </div>
    </div>
  );
}

interface ToggleProps {
  exam: ExamDto;
  onSave: () => void;
  onAlert: () => void;
  savePending?: boolean;
  alertPending?: boolean;
  className?: string;
}

const iconBtn =
  "press flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

/** Bookmark and alert bell, 44 px each. */
export function ExamToggles({ exam, onSave, onAlert, savePending, alertPending, className }: ToggleProps) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button
        type="button"
        aria-label={exam.saved ? "Remove from saved exams" : "Save exam"}
        aria-pressed={exam.saved}
        disabled={savePending}
        onClick={onSave}
        className={cn(iconBtn, exam.saved ? "bg-primary/10 text-primary" : "text-muted-foreground")}
      >
        {savePending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Bookmark className={cn("h-5 w-5", exam.saved && "fill-current")} />}
      </button>
      <button
        type="button"
        aria-label={exam.alertEnabled ? "Turn off deadline alert" : "Turn on deadline alert"}
        aria-pressed={exam.alertEnabled}
        disabled={alertPending}
        onClick={onAlert}
        className={cn(iconBtn, exam.alertEnabled ? "bg-secondary/25 text-secondary-foreground" : "text-muted-foreground")}
      >
        {alertPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Bell className={cn("h-5 w-5", exam.alertEnabled && "fill-current")} />}
      </button>
    </div>
  );
}

interface ExamCardProps extends Omit<ToggleProps, "className"> {
  onOpen: () => void;
  index: number;
}

export function ExamCard({ exam, onOpen, onSave, onAlert, savePending, alertPending, index }: ExamCardProps) {
  const closed = deadlineOf(exam)?.closed ?? false;
  const docs = exam.documentCount ?? exam.documents?.length ?? 0;
  const hasDates = !!parseDay(exam.lastDate) || !!parseDay(exam.examDate);
  return (
    <article
      className={cn(
        "rise-in relative rounded-2xl border border-border/60 bg-card p-4 shadow-card transition-transform active:scale-[0.99]",
        closed && "opacity-90",
      )}
      style={{ "--i": Math.min(index, 7) } as React.CSSProperties}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 pt-1.5">
          <TypeChip type={exam.type} />
          <PdfChip count={docs} />
          <DeadlineChip exam={exam} />
        </div>
        <ExamToggles
          exam={exam}
          onSave={onSave}
          onAlert={onAlert}
          savePending={savePending}
          alertPending={alertPending}
          className="relative z-10 -mr-1 -mt-1 shrink-0"
        />
      </div>

      <h3 className="mt-2 text-base font-semibold leading-snug text-foreground">
        <button
          type="button"
          onClick={onOpen}
          className="line-clamp-2 break-words text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {exam.title}
        </button>
      </h3>
      {exam.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{exam.description}</p>}

      {hasDates && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3">
          <ExamDateTile iso={exam.lastDate} caption="Last date to apply" emphasis={!closed && (deadlineOf(exam)?.tone === "urgent")} />
          <ExamDateTile iso={exam.examDate} caption="Exam date" />
        </div>
      )}
    </article>
  );
}

export function ExamCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex gap-1.5 pt-1.5">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="flex gap-1">
          <Skeleton className="h-11 w-11 rounded-full" />
          <Skeleton className="h-11 w-11 rounded-full" />
        </div>
      </div>
      <Skeleton className="mt-2 h-5 w-4/5" />
      <Skeleton className="mt-2 h-4 w-full" />
      <Skeleton className="mt-1.5 h-4 w-2/3" />
      <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-2.5">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExamListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading exams">
      {Array.from({ length: count }).map((_, i) => (
        <ExamCardSkeleton key={i} />
      ))}
    </div>
  );
}
