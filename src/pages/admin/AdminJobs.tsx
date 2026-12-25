import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CheckCircle2, ChevronLeft, ChevronRight, MapPin, Pencil, Plus, Star, StarOff, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, StatusChip, AdminListSkeleton, AdminFormSkeleton, AdminFormSheet, type ChipTone } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminJobApi, type JobAdminSummaryDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import {
  JobListingFormFields,
  emptyJobFormState,
  jobDetailToFormState,
  jobFormStateToPayload,
  type JobListingFormState,
} from "@/components/jobs/JobListingFormFields";

type Status = JobAdminSummaryDto["status"];

function statusStyle(status: Status): { label: string; tone: ChipTone } {
  switch (status) {
    case "APPROVED": return { label: "Approved", tone: "success" };
    case "REJECTED": return { label: "Rejected", tone: "danger" };
    default: return { label: "Pending", tone: "warning" };
  }
}

const actionBtn = "press min-h-11 gap-1.5 sm:min-h-10";

function JobAdminCard({
  j, onApproveClick, onRejectClick, onToggleFeatured, onDelete, onEditClick, busy,
}: {
  j: JobAdminSummaryDto;
  onApproveClick: () => void;
  onRejectClick: () => void;
  onToggleFeatured: () => void;
  onDelete: () => void;
  onEditClick: () => void;
  busy: boolean;
}) {
  const st = statusStyle(j.status);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold text-foreground">{j.title}</p>
              {j.featured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                  <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
                </span>
              )}
              {j.postedByAdmin && <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">Admin post</span>}
            </div>
            <p className="mt-0.5 truncate text-sm text-foreground/80">{j.company}</p>
            {j.location && (
              <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /> {j.location}
              </p>
            )}
          </div>
          <StatusChip label={st.label} tone={st.tone} className="shrink-0" />
        </div>
        {!j.postedByAdmin && (j.submittedByName || j.submittedByEmail) && (
          <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">Submitted by:</span> {[j.submittedByName, j.submittedByEmail].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border/60 p-3">
        {(j.status === "PENDING" || j.status === "REJECTED") && (
          <Button size="sm" variant="outline" className={`${actionBtn} border-success/40 text-success`} onClick={onApproveClick} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Approve
          </Button>
        )}
        {j.status === "PENDING" && (
          <Button size="sm" variant="outline" className={`${actionBtn} border-destructive/40 text-destructive`} onClick={onRejectClick} disabled={busy}>
            <XCircle className="h-4 w-4" aria-hidden /> Reject
          </Button>
        )}
        {j.status === "APPROVED" && (
          <Button size="sm" variant="outline" className={actionBtn} onClick={onToggleFeatured} disabled={busy}>
            {j.featured ? <StarOff className="h-4 w-4" aria-hidden /> : <Star className="h-4 w-4" aria-hidden />}
            {j.featured ? "Unfeature" : "Feature"}
          </Button>
        )}
        <Button size="sm" variant="outline" className={actionBtn} onClick={onEditClick} disabled={busy}>
          <Pencil className="h-4 w-4" aria-hidden /> Edit
        </Button>
        <Button size="sm" variant="outline" className={`${actionBtn} ml-auto text-destructive`} onClick={onDelete} disabled={busy}>
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </Button>
      </div>
    </div>
  );
}

type FormErrors = Partial<Record<keyof JobListingFormState, string>>;

function validateForm(f: JobListingFormState): FormErrors {
  const e: FormErrors = {};
  if (!f.title.trim()) e.title = "Required";
  if (!f.company.trim()) e.company = "Required";
  if (!f.description.trim()) e.description = "Required";
  if (f.applyUrl.trim() && !/^https?:\/\/.+/i.test(f.applyUrl.trim())) e.applyUrl = "Must start with http:// or https://";
  return e;
}

export default function AdminJobs() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approveTarget, setApproveTarget] = useState<string | null>(null);
  const [approveFeatured, setApproveFeatured] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<JobListingFormState>(emptyJobFormState);
  const [createErrors, setCreateErrors] = useState<FormErrors>({});
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<JobListingFormState | null>(null);
  const [editErrors, setEditErrors] = useState<FormErrors>({});
  const editInitial = useRef<string>("");

  const q = useQuery({
    queryKey: ["admin", "jobs", page, statusFilter],
    queryFn: () => adminJobApi.list({ status: statusFilter, page, size: 20 }),
  });
  const data = q.data;

  const editQ = useQuery({
    queryKey: ["admin", "jobs", "detail", editId],
    queryFn: () => adminJobApi.get(editId!),
    enabled: !!editId,
  });
  const editDetail = editQ.data;

  useEffect(() => {
    if (!editId || !editDetail || editDetail.id !== editId) return;
    const st = jobDetailToFormState(editDetail);
    editInitial.current = JSON.stringify(st);
    setEditForm(st);
  }, [editDetail, editId]);

  const openEdit = (id: string) => { setEditId(id); setEditForm(null); setEditErrors({}); };
  const closeEdit = () => { setEditId(null); setEditForm(null); };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] });
    queryClient.invalidateQueries({ queryKey: ["jobs"] });
  };
  const onError = (err: unknown) => toast.error(friendlyErrorText(err));

  const approveMutation = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) => adminJobApi.approve(id, featured),
    onSuccess: () => { toast.success("Job approved"); setApproveTarget(null); invalidate(); },
    onError,
  });
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminJobApi.reject(id, reason),
    onSuccess: () => { toast.success("Job rejected"); setRejectTarget(null); setRejectReason(""); invalidate(); },
    onError,
  });
  const featuredMutation = useMutation({
    mutationFn: (id: string) => adminJobApi.toggleFeatured(id),
    onSuccess: () => { toast.success("Featured status updated"); invalidate(); },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminJobApi.delete(id),
    onSuccess: () => { toast.success("Job deleted"); invalidate(); },
    onError,
  });
  const createMutation = useMutation({
    mutationFn: (body: ReturnType<typeof jobFormStateToPayload>) => adminJobApi.create(body),
    onSuccess: () => { toast.success("Job published"); setCreateOpen(false); setCreateForm(emptyJobFormState); invalidate(); },
    onError,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReturnType<typeof jobFormStateToPayload> }) => adminJobApi.update(id, body),
    onSuccess: () => { toast.success("Job updated"); closeEdit(); invalidate(); },
    onError,
  });

  const filtered = (data?.content ?? []).filter((j) => {
    const s = search.trim().toLowerCase();
    if (!s) return true;
    return (
      j.title?.toLowerCase().includes(s) ||
      j.company?.toLowerCase().includes(s) ||
      j.submittedByName?.toLowerCase().includes(s) ||
      j.submittedByEmail?.toLowerCase().includes(s) ||
      j.location?.toLowerCase().includes(s)
    );
  });

  const totalPages = data?.totalPages ?? 1;
  const busy = approveMutation.isPending || rejectMutation.isPending || featuredMutation.isPending || deleteMutation.isPending;
  const filtersActive = !!search || statusFilter !== "ALL";
  const openCreate = () => { setCreateForm(emptyJobFormState); setCreateErrors({}); setCreateOpen(true); };

  const askDelete = async (j: JobAdminSummaryDto) => {
    if (await confirm({ title: `Delete "${j.title}"?`, description: "This permanently removes the job listing.", confirmLabel: "Delete", destructive: true })) {
      deleteMutation.mutate(j.id);
    }
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Job listings"
        description="Publish roles, review member submissions, and feature key openings"
        actions={
          <Button className="press min-h-11 gap-1.5" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden /> Post job
          </Button>
        }
      />

      <AdminFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search title, company, submitter">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </AdminFilterBar>

      {q.isLoading ? (
        <AdminListSkeleton rows={5} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-8 w-8 text-primary" />}
          title="No jobs found"
          description={filtersActive ? "No jobs match your search or filter." : "No job listings yet. Post the first opening for the community."}
          action={filtersActive ? { label: "Clear filters", onClick: () => { setSearch(""); setStatusFilter("ALL"); setPage(0); } } : { label: "Post job", onClick: openCreate }}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((j, i) => (
            <div key={j.id} className="rise-in" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <JobAdminCard
                j={j}
                busy={busy}
                onApproveClick={() => { setApproveTarget(j.id); setApproveFeatured(false); }}
                onRejectClick={() => { setRejectTarget(j.id); setRejectReason(""); }}
                onToggleFeatured={() => featuredMutation.mutate(j.id)}
                onDelete={() => askDelete(j)}
                onEditClick={() => openEdit(j.id)}
              />
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && !q.isLoading && !q.isError && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Page {page + 1} of {totalPages} · {data?.totalElements ?? 0} total</p>
          <div className="flex gap-2">
            <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Previous page" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Approve */}
      <AdminFormSheet
        open={!!approveTarget}
        onOpenChange={(o) => { if (!o) setApproveTarget(null); }}
        title="Approve job"
        description="The job becomes visible on the job board."
        submitLabel="Approve"
        saving={approveMutation.isPending}
        onSubmit={() => approveTarget && approveMutation.mutate({ id: approveTarget, featured: approveFeatured })}
      >
        <div className="flex min-h-11 items-center gap-3">
          <Checkbox id="feat" checked={approveFeatured} onCheckedChange={(c) => setApproveFeatured(c === true)} />
          <Label htmlFor="feat" className="cursor-pointer font-normal">Mark as featured on the job board</Label>
        </div>
      </AdminFormSheet>

      {/* Reject */}
      <AdminFormSheet
        open={!!rejectTarget}
        onOpenChange={(o) => { if (!o) setRejectTarget(null); }}
        title="Reject job"
        description="The reason is shown to the submitter."
        submitLabel="Reject job"
        saving={rejectMutation.isPending}
        dirty={!!rejectReason.trim()}
        submitDisabled={!rejectReason.trim()}
        onSubmit={() => rejectTarget && rejectMutation.mutate({ id: rejectTarget, reason: rejectReason.trim() })}
      >
        <div className="space-y-2">
          <Label htmlFor="job-reject">Reason</Label>
          <Textarea id="job-reject" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={4} maxLength={500} placeholder="e.g. Missing salary or contact details" />
          <p className="text-sm text-muted-foreground">{rejectReason.length}/500 characters</p>
        </div>
      </AdminFormSheet>

      {/* Create */}
      <AdminFormSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Post a job"
        description="Published immediately as an admin post."
        submitLabel="Publish"
        saving={createMutation.isPending}
        dirty={JSON.stringify(createForm) !== JSON.stringify(emptyJobFormState)}
        onSubmit={() => {
          const e = validateForm(createForm);
          setCreateErrors(e);
          if (Object.keys(e).length === 0) createMutation.mutate(jobFormStateToPayload(createForm));
        }}
      >
        <JobListingFormFields form={createForm} onChange={(p) => setCreateForm((f) => ({ ...f, ...p }))} errors={createErrors} />
      </AdminFormSheet>

      {/* Edit */}
      <AdminFormSheet
        open={!!editId}
        onOpenChange={(o) => { if (!o) closeEdit(); }}
        title="Edit job"
        submitLabel="Save changes"
        saving={updateMutation.isPending}
        dirty={!!editForm && JSON.stringify(editForm) !== editInitial.current}
        submitDisabled={!editForm}
        onSubmit={() => {
          if (!editForm || !editId) return;
          const e = validateForm(editForm);
          setEditErrors(e);
          if (Object.keys(e).length === 0) updateMutation.mutate({ id: editId, body: jobFormStateToPayload(editForm) });
        }}
      >
        {editQ.isError ? (
          <ErrorState compact error={editQ.error} onRetry={() => editQ.refetch()} retrying={editQ.isRefetching} />
        ) : !editForm ? (
          <AdminFormSkeleton fields={4} />
        ) : (
          <JobListingFormFields form={editForm} onChange={(p) => setEditForm((f) => ({ ...f!, ...p }))} errors={editErrors} />
        )}
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}
