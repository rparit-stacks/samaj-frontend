import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ExamDocumentsList } from "@/components/dialogs/ExamDocumentsList";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bell, Bookmark, CheckCircle2, ChevronDown, ExternalLink, FileText, Info, ListChecks, Loader2, RefreshCw, Share2, CalendarClock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExamDto } from "@/lib/api";
import type { ExamPaperDocument } from "@/types/examPaper";
import { DeadlineChip, PdfChip, TypeChip } from "@/components/exams/ExamParts";
import { daysUntil, deadlineOf, formatDateLong } from "@/components/exams/exam-utils";
import { useExamToggles } from "@/components/exams/useExamToggles";

interface ExamDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam?: ExamDto;
  /** Full detail (paper, documents) is still loading; the list snapshot is shown meanwhile. */
  detailLoading?: boolean;
  detailError?: boolean;
  onRetryDetail?: () => void;
}

function Section({ icon: Icon, title, children }: { icon: typeof Info; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2.5 text-base font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
          <Icon className="h-4 w-4" />
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

const footerIconBtn =
  "press flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[1.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function ExamDetailDialog({ open, onOpenChange, exam, detailLoading, detailError, onRetryDetail }: ExamDetailDialogProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const { toggleSave, toggleAlert, isPending } = useExamToggles();

  if (!exam) return null;

  const deadline = deadlineOf(exam);
  const closed = deadline?.closed ?? false;
  const docs = exam.documents ?? [];
  const paper = exam.paper as ExamPaperDocument | undefined | null;
  const paperSections = paper?.sections ?? [];

  const timeline = [
    { key: "notification", label: "Notification released", iso: exam.notificationDate },
    { key: "last", label: "Last date to apply", iso: exam.lastDate },
    { key: "exam", label: "Exam date", iso: exam.examDate },
  ]
    .filter((t) => !!formatDateLong(t.iso))
    .sort((a, b) => new Date(a.iso!).getTime() - new Date(b.iso!).getTime());

  const savePending = isPending("save", exam.id);
  const alertPending = isPending("alert", exam.id);
  const shareUrl = `${window.location.origin}/exams?examId=${encodeURIComponent(exam.id)}`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <TypeChip type={exam.type} />
              <DeadlineChip exam={exam} />
              <PdfChip count={docs.length} />
            </div>
            <DialogTitle className="text-xl leading-snug">{exam.title}</DialogTitle>
            <DialogDescription className="sr-only">Exam details, important dates and documents</DialogDescription>
          </DialogHeader>

          <div className="space-y-7 pb-2">
            {detailError && (
              <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-destructive/5 p-3 text-sm">
                <span className="text-foreground">Some details could not be loaded.</span>
                {onRetryDetail && (
                  <Button type="button" variant="outline" size="sm" className="press min-h-11 shrink-0 gap-2" onClick={onRetryDetail}>
                    <RefreshCw className="h-4 w-4" aria-hidden />
                    Retry
                  </Button>
                )}
              </div>
            )}

            {exam.description?.trim() && (
              <Section icon={Info} title="Overview">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/85">{exam.description}</p>
              </Section>
            )}

            {exam.eligibility?.trim() && (
              <Section icon={CheckCircle2} title="Eligibility">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/85">{exam.eligibility}</p>
              </Section>
            )}

            {timeline.length > 0 && (
              <Section icon={CalendarClock} title="Important dates">
                <ol className="space-y-0">
                  {timeline.map((t, i) => {
                    const days = daysUntil(t.iso);
                    const past = days !== null && days < 0;
                    const isLast = t.key === "last";
                    return (
                      <li key={t.key} className="relative flex gap-3 pb-5 last:pb-0">
                        {i < timeline.length - 1 && <span aria-hidden className="absolute left-[9px] top-5 h-full w-0.5 bg-border" />}
                        <span
                          aria-hidden
                          className={cn(
                            "relative mt-1 h-5 w-5 shrink-0 rounded-full border-[3px] bg-background",
                            past ? "border-muted-foreground/40" : isLast && !closed ? "border-primary bg-primary/20" : "border-primary",
                          )}
                        />
                        <div className="min-w-0">
                          <p className="text-sm text-muted-foreground">{t.label}</p>
                          <p className={cn("text-[15px] font-semibold", past ? "text-muted-foreground" : "text-foreground")}>{formatDateLong(t.iso)}</p>
                          {isLast && deadline && !closed && <p className="text-sm font-medium text-foreground/80">{deadline.label}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Section>
            )}

            {detailLoading && paperSections.length === 0 && docs.length === 0 && (
              <div className="space-y-3" role="status" aria-label="Loading more details">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-16 w-full rounded-2xl" />
              </div>
            )}

            {paperSections.length > 0 && (
              <Section icon={ListChecks} title="Syllabus and paper">
                <div className="space-y-2">
                  {paperSections.map((sec) => (
                    <Collapsible key={sec.id} defaultOpen={paperSections.length <= 2} className="group">
                      <CollapsibleTrigger className="press flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-card px-4 text-left text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="min-w-0 flex-1 truncate">{sec.title || "Untitled section"}</span>
                        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
                      </CollapsibleTrigger>
                      <CollapsibleContent className="space-y-2 px-1 pt-3">
                        {sec.description ? <p className="px-2 text-sm text-muted-foreground">{sec.description}</p> : null}
                        <ul className="space-y-2 px-2 pb-1">
                          {(sec.questions ?? []).map((q) => (
                            <li key={q.id} className="border-l-2 border-primary/30 pl-3 text-sm leading-relaxed text-muted-foreground">
                              <span className="font-medium text-foreground">{q.type}</span>
                              <span className="mx-1.5" aria-hidden>·</span>
                              <span>{q.prompt || "No prompt"}</span>
                            </li>
                          ))}
                        </ul>
                      </CollapsibleContent>
                    </Collapsible>
                  ))}
                </div>
              </Section>
            )}

            {docs.length > 0 && (
              <Section icon={FileText} title="Documents">
                <ExamDocumentsList documents={docs} />
              </Section>
            )}
          </div>

          {/* Sticky action footer */}
          <div className="sticky bottom-0 z-10 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] flex items-center gap-2 border-t border-border/60 bg-background/95 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-4">
            {exam.applyUrl ? (
              <Button asChild className="press h-12 min-w-0 flex-1 gap-2 text-base">
                <a href={exam.applyUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="truncate">{closed ? "Official website" : "Apply now"}</span>
                </a>
              </Button>
            ) : (
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">No application link yet</p>
            )}
            <button
              type="button"
              aria-label={exam.saved ? "Remove from saved exams" : "Save exam"}
              aria-pressed={exam.saved}
              disabled={savePending}
              onClick={() => toggleSave(exam)}
              className={cn(footerIconBtn, exam.saved ? "border-primary bg-primary/10 text-primary" : "border-input bg-card text-foreground")}
            >
              {savePending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Bookmark className={cn("h-5 w-5", exam.saved && "fill-current")} />}
            </button>
            <button
              type="button"
              aria-label={exam.alertEnabled ? "Turn off deadline alert" : "Turn on deadline alert"}
              aria-pressed={exam.alertEnabled}
              disabled={alertPending}
              onClick={() => toggleAlert(exam)}
              className={cn(footerIconBtn, exam.alertEnabled ? "border-secondary bg-secondary/25 text-secondary-foreground" : "border-input bg-card text-foreground")}
            >
              {alertPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Bell className={cn("h-5 w-5", exam.alertEnabled && "fill-current")} />}
            </button>
            <button
              type="button"
              aria-label="Share exam"
              onClick={() => setShareOpen(true)}
              className={cn(footerIconBtn, "border-input bg-card text-foreground")}
            >
              <Share2 className="h-5 w-5" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={exam.title} url={shareUrl} />
    </>
  );
}
