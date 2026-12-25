import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, MessageSquareWarning } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { jobApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { jobDetailToFormState, jobFormStateToPayload, type JobListingFormState } from "@/components/jobs/JobListingFormFields";
import { ManageJobForm } from "@/components/jobs/manage-JobForm";
import { ManageFormSkeleton, ManageStatusChip, deriveManageStatus } from "@/components/jobs/manage-status";
import { useToast } from "@/hooks/use-toast";
import { friendlyError, friendlyErrorText } from "@/lib/errors";

export default function JobEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);

  const q = useQuery({
    queryKey: ["jobs", "my", id],
    queryFn: () => jobApi.getMine(id!),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });
  const job = q.data;
  const initial = useMemo(() => (job ? jobDetailToFormState(job) : null), [job]);

  const mutation = useMutation({
    mutationFn: (form: JobListingFormState) => jobApi.update(id!, jobFormStateToPayload(form)),
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast({ title: "Changes saved", description: "Your listing is pending review again after edits." });
      navigate(`/jobs/my/${id}`);
    },
    onError: (e) => {
      toast({ title: "Could not save", description: friendlyErrorText(e), variant: "destructive" });
    },
  });

  const title = "Edit job";

  if (q.isLoading) {
    return (
      <AppLayout title={title}>
        <ManageFormSkeleton />
      </AppLayout>
    );
  }

  if (q.isError || !job || !initial) {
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
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        </div>
      </AppLayout>
    );
  }

  if (job.status === "APPROVED") {
    return (
      <AppLayout title={title}>
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <div className="flex gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-foreground" aria-hidden />
            <div className="space-y-3">
              <div>
                <p className="font-semibold">Approved listings cannot be edited here</p>
                <p className="mt-1 text-sm text-muted-foreground">Contact a community admin if you need changes to a live job post.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild className="press h-11">
                  <Link to={`/jobs/${job.id}`}>View public listing</Link>
                </Button>
                <Button asChild variant="outline" className="press h-11">
                  <Link to={`/jobs/my/${job.id}`}>Back to my listing</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  const notice = (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        Current status <ManageStatusChip status={deriveManageStatus(job.status, job.deadline)} />
      </div>
      {job.status === "REJECTED" && job.rejectionReason && (
        <div className="flex gap-3 rounded-2xl border border-destructive/20 bg-destructive/10 p-4" role="note">
          <MessageSquareWarning className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-destructive">Reviewer feedback</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{job.rejectionReason}</p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <AppLayout title={title}>
      <ManageJobForm
        key={`${job.id}-${job.updatedAt}`}
        mode="edit"
        initial={initial}
        onSubmit={(f) => mutation.mutate(f)}
        submitting={mutation.isPending}
        saved={saved}
        cancelTo={`/jobs/my/${job.id}`}
        notice={notice}
      />
    </AppLayout>
  );
}
