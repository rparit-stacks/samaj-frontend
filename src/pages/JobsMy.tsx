import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarClock, Eye, ExternalLink, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { jobApi, type JobSummaryDto } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { jobDeadlineLabel, jobSalaryLabel, jobTypeLabel } from "@/lib/jobConstants";
import { ManageListSkeleton, ManageStatusChip, deriveManageStatus, formatManageDate } from "@/components/jobs/manage-status";
import { cn } from "@/lib/utils";

function JobCard({
  job,
  index,
  deleting,
  onDelete,
}: {
  job: JobSummaryDto;
  index: number;
  deleting: boolean;
  onDelete: (job: JobSummaryDto) => void;
}) {
  const status = deriveManageStatus(job.status, job.deadline);
  const salary = jobSalaryLabel(job.salaryMin, job.salaryMax);
  const dl = status === "APPROVED" ? jobDeadlineLabel(job.deadline) : null;
  const posted = formatManageDate(job.createdAt);
  const canEdit = job.status !== "APPROVED";
  const meta = [job.jobType ? jobTypeLabel(job.jobType) : null, salary].filter(Boolean) as string[];

  return (
    <li className="rise-in" style={{ "--i": index } as React.CSSProperties}>
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
        <Link
          to={`/jobs/my/${job.id}`}
          className="press-sm block space-y-3 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-2 text-base font-semibold leading-snug">{job.title}</h2>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{job.company}</p>
            </div>
            <ManageStatusChip status={status} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            {job.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" aria-hidden /> {job.location}
              </span>
            )}
            {meta.length > 0 && <span>{meta.join(" · ")}</span>}
            {dl && <span className={cn("inline-flex items-center gap-1.5", dl.urgent && "font-medium text-destructive")}>
              <CalendarClock className="h-4 w-4" aria-hidden /> {dl.text}
            </span>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {posted && <span>Posted {posted}</span>}
            {job.status === "APPROVED" && typeof job.viewCount === "number" && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Eye className="h-4 w-4" aria-hidden /> {job.viewCount} {job.viewCount === 1 ? "view" : "views"}
              </span>
            )}
          </div>
        </Link>
        <div className="flex gap-2 border-t border-border/60 p-3">
          {canEdit ? (
            <Button asChild variant="outline" className="press h-11 flex-1 gap-1.5">
              <Link to={`/jobs/my/${job.id}/edit`}>
                <Pencil className="h-4 w-4" aria-hidden /> Edit
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="press h-11 flex-1 gap-1.5">
              <Link to={`/jobs/${job.id}`}>
                <ExternalLink className="h-4 w-4" aria-hidden /> View live
              </Link>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="press h-11 flex-1 gap-1.5 border-destructive/30 text-destructive"
            onClick={() => onDelete(job)}
            disabled={deleting}
            aria-label={`Delete ${job.title}`}
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
            Delete
          </Button>
        </div>
      </div>
    </li>
  );
}

export default function JobsMy() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const q = useQuery({
    queryKey: ["jobs", "my", "list"],
    queryFn: () => jobApi.listMine({ page: 0, size: 50 }),
  });

  const del = useMutation({
    mutationFn: (id: string) => jobApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast({ title: "Listing removed" });
    },
    onError: (e) => toast({ title: "Could not delete", description: friendlyErrorText(e), variant: "destructive" }),
  });

  const onDelete = async (job: JobSummaryDto) => {
    const ok = await confirm({
      title: "Delete this listing?",
      description: `"${job.title}" will be removed. This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) del.mutate(job.id);
  };

  const rows = q.data?.content ?? [];

  return (
    <AppLayout
      title="My job posts"
      pullToRefresh={async () => {
        await q.refetch();
      }}
      headerActions={
        <Button asChild size="icon" variant="ghost" className="press h-11 w-11">
          <Link to="/jobs/submit" aria-label="Post a job">
            <Plus className="h-5 w-5" />
          </Link>
        </Button>
      }
    >
      <div className="mx-auto w-full max-w-2xl space-y-5 p-4 pb-24 md:p-6">
        {q.isLoading ? (
          <ManageListSkeleton />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="file"
            title="No job posts yet"
            description="Share an opening with the community. Every listing is reviewed by an admin before it goes live."
            action={{ label: "Post a job", onClick: () => navigate("/jobs/submit") }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {rows.length} {rows.length === 1 ? "listing" : "listings"}
              </p>
              <Button asChild className="press h-11 gap-1.5">
                <Link to="/jobs/submit">
                  <Plus className="h-4 w-4" aria-hidden /> Post a job
                </Link>
              </Button>
            </div>
            <ul className="space-y-4">
              {rows.map((j, i) => (
                <JobCard key={j.id} job={j} index={Math.min(i, 8)} deleting={del.isPending && del.variables === j.id} onDelete={onDelete} />
              ))}
            </ul>
          </>
        )}
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
