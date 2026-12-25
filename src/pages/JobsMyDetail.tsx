import { useNavigate, useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Hourglass, Loader2, MessageSquareWarning, Pencil, Send, Trash2, XCircle } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { jobApi, type JobDetailDto } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { friendlyError, friendlyErrorText } from "@/lib/errors";
import { ManageJobPreview } from "@/components/jobs/manage-JobPreview";
import {
  ManageDetailSkeleton,
  ManageStatusChip,
  deriveManageStatus,
  formatManageDate,
} from "@/components/jobs/manage-status";
import { cn } from "@/lib/utils";

type Step = { key: string; title: string; detail?: string; state: "done" | "current" | "failed" | "upcoming"; icon: React.ElementType };

function buildTimeline(job: JobDetailDto): Step[] {
  const submitted = formatManageDate(job.createdAt);
  const updated = job.updatedAt !== job.createdAt ? formatManageDate(job.updatedAt) : null;
  const steps: Step[] = [
    { key: "sub", title: job.postedByAdmin ? "Posted by an admin" : "Submitted", detail: submitted ?? undefined, state: "done", icon: Send },
  ];
  if (job.status === "PENDING") {
    steps.push({ key: "rev", title: "Waiting for admin review", detail: "You will be notified when there is a decision.", state: "current", icon: Hourglass });
    steps.push({ key: "live", title: "Live on the job board", state: "upcoming", icon: CheckCircle2 });
  } else if (job.status === "APPROVED") {
    steps.push({ key: "rev", title: "Approved", detail: updated ? `Updated ${updated}` : undefined, state: "done", icon: CheckCircle2 });
    const expired = deriveManageStatus(job.status, job.deadline) === "EXPIRED";
    steps.push({
      key: "live",
      title: expired ? "Deadline passed" : "Live on the job board",
      detail: expired ? (formatManageDate(job.deadline) ?? undefined) : undefined,
      state: expired ? "done" : "current",
      icon: expired ? XCircle : CheckCircle2,
    });
  } else {
    steps.push({ key: "rev", title: "Needs changes", detail: updated ? `Updated ${updated}` : undefined, state: "failed", icon: XCircle });
    steps.push({ key: "live", title: "Edit and resubmit for another review", state: "upcoming", icon: Pencil });
  }
  return steps;
}

function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-0" aria-label="Review progress">
      {steps.map((s, i) => {
        const Icon = s.icon;
        const last = i === steps.length - 1;
        return (
          <li key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                  s.state === "done" && "bg-success/10 text-success",
                  s.state === "current" && "bg-secondary/25 text-foreground",
                  s.state === "failed" && "bg-destructive/10 text-destructive",
                  s.state === "upcoming" && "bg-muted text-muted-foreground"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {!last && <span className="my-1 w-px flex-1 bg-border" aria-hidden />}
            </div>
            <div className={cn("min-w-0 pb-5", last && "pb-0")}>
              <p className={cn("text-sm font-semibold leading-9", s.state === "upcoming" && "text-muted-foreground")}>{s.title}</p>
              {s.detail && <p className="-mt-1.5 text-sm text-muted-foreground">{s.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function JobsMyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const q = useQuery({
    queryKey: ["jobs", "my", id],
    queryFn: () => jobApi.getMine(id!),
    enabled: !!id,
  });
  const job = q.data;

  const deleteMutation = useMutation({
    mutationFn: () => jobApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast({ title: "Listing removed" });
      navigate("/jobs/my", { replace: true });
    },
    onError: (e) => toast({ title: "Could not delete", description: friendlyErrorText(e), variant: "destructive" }),
  });

  const onDelete = async () => {
    const ok = await confirm({
      title: "Delete this listing?",
      description: "It will be removed for good. This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deleteMutation.mutate();
  };

  const title = "My job post";

  if (q.isLoading) {
    return (
      <AppLayout title={title}>
        <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
          <ManageDetailSkeleton />
        </div>
      </AppLayout>
    );
  }

  if (q.isError || !job) {
    const kind = q.isError ? friendlyError(q.error).kind : "notFound";
    if (kind === "notFound" || kind === "forbidden") {
      return (
        <AppLayout title={title}>
          <EmptyState
            icon="file"
            title="Listing not found"
            description="This job post does not exist, or it belongs to someone else."
            action={{ label: "Go to my job posts", onClick: () => navigate("/jobs/my") }}
          />
        </AppLayout>
      );
    }
    return (
      <AppLayout title={title}>
        <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const status = deriveManageStatus(job.status, job.deadline);
  const canEdit = job.status !== "APPROVED";

  return (
    <AppLayout
      title={title}
      pullToRefresh={async () => {
        await q.refetch();
      }}
    >
      <div className="mx-auto w-full max-w-2xl space-y-5 p-4 pb-24 md:p-6">
        <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6" aria-label="Status">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Status</h2>
            <ManageStatusChip status={status} />
          </div>

          {job.status === "REJECTED" && job.rejectionReason && (
            <div className="flex gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-3" role="note">
              <MessageSquareWarning className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-destructive">Reviewer feedback</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{job.rejectionReason}</p>
              </div>
            </div>
          )}
          {job.status === "PENDING" && (
            <p className="text-sm text-muted-foreground">Your listing is in the review queue and is not visible to members yet.</p>
          )}

          <Timeline steps={buildTimeline(job)} />

          <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row">
            {job.status === "APPROVED" && (
              <Button asChild className="press h-12 gap-2 sm:flex-1">
                <Link to={`/jobs/${job.id}`}>
                  View on job board <ExternalLink className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            )}
            {canEdit && (
              <Button asChild className="press h-12 gap-2 sm:flex-1">
                <Link to={`/jobs/my/${job.id}/edit`}>
                  <Pencil className="h-4 w-4" aria-hidden /> Edit and resubmit
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="press h-12 gap-2 border-destructive/30 text-destructive sm:flex-1"
              onClick={onDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
              {deleteMutation.isPending ? "Deleting" : "Delete"}
            </Button>
          </div>
          {!canEdit && <p className="text-sm text-muted-foreground">Approved listings cannot be edited here. Contact a community admin for changes.</p>}
        </section>

        <div className="space-y-3">
          <h2 className="px-1 text-base font-semibold">Preview as members see it</h2>
          <ManageJobPreview job={job} />
        </div>
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
