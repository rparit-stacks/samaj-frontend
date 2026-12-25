import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { jobApi } from "@/lib/api";
import { emptyJobFormState, jobFormStateToPayload, type JobListingFormState } from "@/components/jobs/JobListingFormFields";
import { ManageJobForm } from "@/components/jobs/manage-JobForm";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";

export default function JobSubmit() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);

  const mutation = useMutation({
    mutationFn: (form: JobListingFormState) => jobApi.submit(jobFormStateToPayload(form)),
    onSuccess: (res) => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast({
        title: "Submitted for review",
        description: "An admin will review your listing before it appears on the job board.",
      });
      navigate(`/jobs/my/${res.id}`);
    },
    onError: (e) => {
      toast({ title: "Could not submit", description: friendlyErrorText(e), variant: "destructive" });
    },
  });

  return (
    <AppLayout title="Post a job">
      <ManageJobForm
        mode="create"
        initial={emptyJobFormState}
        onSubmit={(f) => mutation.mutate(f)}
        submitting={mutation.isPending}
        saved={saved}
        cancelTo="/jobs"
      />
    </AppLayout>
  );
}
