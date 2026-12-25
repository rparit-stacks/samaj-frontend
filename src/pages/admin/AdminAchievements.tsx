import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, RefreshCw, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, StatusChip, type ChipTone } from "@/components/admin/kit";
import {
  adminAchieversApi,
  type AchievementAdminSummaryDto,
  type AchievementDetailDto,
  type AchievementFieldItem,
  type AchievementFieldTemplateDto,
} from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";

const FILTER_ALL = "__all__";

const STATUS_TONE: Record<string, { label: string; tone: ChipTone }> = {
  APPROVED: { label: "Approved", tone: "success" },
  PENDING: { label: "Pending", tone: "warning" },
  REJECTED: { label: "Rejected", tone: "danger" },
};
const chip = (s: string) => {
  const c = STATUS_TONE[s] ?? { label: s, tone: "neutral" as ChipTone };
  return <StatusChip label={c.label} tone={c.tone} />;
};

export default function AdminAchievements() {
  const { confirm, confirmDialog } = useConfirm();
  const qc = useQueryClient();
  const [status, setStatus] = useState(FILTER_ALL);
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<AchievementDetailDto | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [marqueeDays, setMarqueeDays] = useState(3);
  const [rejectReason, setRejectReason] = useState("");
  const [editHeadline, setEditHeadline] = useState("");
  const [editStatus, setEditStatus] = useState("PENDING");
  const [editFieldsJson, setEditFieldsJson] = useState("[]");
  const [editMarqueeEnabled, setEditMarqueeEnabled] = useState(true);
  const [editMarqueeStart, setEditMarqueeStart] = useState("");
  const [editMarqueeEnd, setEditMarqueeEnd] = useState("");
  const [editRejection, setEditRejection] = useState("");

  const listQuery = useQuery({
    queryKey: ["admin", "achievements", status, page],
    queryFn: () => adminAchieversApi.list({ status: status === FILTER_ALL ? undefined : status, page, size: 20 }),
  });

  const applyDetailToForm = (d: AchievementDetailDto) => {
    setDetail(d);
    setEditHeadline(d.headline);
    setEditStatus(d.status);
    setEditFieldsJson(JSON.stringify(d.fields, null, 2));
    setEditMarqueeEnabled(d.marqueeEnabled);
    setEditMarqueeStart(d.marqueeStart ? d.marqueeStart.slice(0, 16) : "");
    setEditMarqueeEnd(d.marqueeEnd ? d.marqueeEnd.slice(0, 16) : "");
    setEditRejection(d.rejectionReason ?? "");
  };

  const openWith = async (row: AchievementAdminSummaryDto, then: () => void) => {
    setLoadingId(row.id);
    try {
      applyDetailToForm(await adminAchieversApi.get(row.id));
      then();
    } catch (e) {
      toast.error(friendlyErrorText(e));
    } finally {
      setLoadingId(null);
    }
  };
  const openEdit = (row: AchievementAdminSummaryDto) => openWith(row, () => setEditOpen(true));
  const openApprove = (row: AchievementAdminSummaryDto) => openWith(row, () => { setMarqueeDays(3); setApproveOpen(true); });
  const openReject = (row: AchievementAdminSummaryDto) => openWith(row, () => { setRejectReason(""); setRejectOpen(true); });

  const done = (msg: string) => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ["admin", "achievements"] });
    qc.invalidateQueries({ queryKey: ["achievers"] });
    setEditOpen(false);
    setApproveOpen(false);
    setRejectOpen(false);
    setDetail(null);
  };

  let fieldsJsonError: string | null = null;
  try {
    const parsed = JSON.parse(editFieldsJson);
    if (!Array.isArray(parsed)) fieldsJsonError = "Fields must be a JSON list.";
  } catch {
    fieldsJsonError = "This is not valid JSON.";
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!detail) return;
      const fields = JSON.parse(editFieldsJson) as AchievementFieldItem[];
      return adminAchieversApi.fullUpdate(detail.id, {
        headline: editHeadline.trim(),
        fields,
        status: editStatus,
        marqueeEnabled: editMarqueeEnabled,
        marqueeStart: editMarqueeStart ? new Date(editMarqueeStart).toISOString() : null,
        marqueeEnd: editMarqueeEnd ? new Date(editMarqueeEnd).toISOString() : null,
        rejectionReason: editRejection.trim() || null,
      });
    },
    onSuccess: () => done("Saved"),
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const approveMutation = useMutation({
    mutationFn: () => (detail ? adminAchieversApi.approve(detail.id, { marqueeDays, marqueeEnabled: true }) : Promise.resolve(null)),
    onSuccess: () => done("Approved"),
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: () => (detail ? adminAchieversApi.reject(detail.id, rejectReason.trim()) : Promise.resolve(null)),
    onSuccess: () => done("Rejected"),
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminAchieversApi.delete(id),
    onSuccess: () => done("Deleted"),
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const askDelete = async () => {
    if (!detail) return;
    const ok = await confirm({ title: "Delete this achievement?", description: "This cannot be undone.", confirmLabel: "Delete", destructive: true });
    if (ok) deleteMutation.mutate(detail.id);
  };

  const rows = listQuery.data?.content ?? [];

  const rowActions = (row: AchievementAdminSummaryDto) => (
    <div className="flex items-center gap-1">
      {loadingId === row.id && <Loader2 className="mr-1 h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading" />}
      <Button variant="outline" size="icon" className="press h-11 w-11" aria-label={`Edit ${row.headline}`} disabled={loadingId != null} onClick={() => openEdit(row)}><Pencil className="h-4 w-4" /></Button>
      <Button variant="outline" size="icon" className="press h-11 w-11 text-success" aria-label={`Approve ${row.headline}`} disabled={loadingId != null} onClick={() => openApprove(row)}><Check className="h-4 w-4" /></Button>
      <Button variant="outline" size="icon" className="press h-11 w-11 text-destructive" aria-label={`Reject ${row.headline}`} disabled={loadingId != null} onClick={() => openReject(row)}><X className="h-4 w-4" /></Button>
    </div>
  );

  return (
    <AdminLayout>
      <AdminPageHeader title="Achievers" description="Review submissions, schedule the home marquee and manage field templates." />

      <Tabs defaultValue="achievements" className="space-y-4">
        <TabsList className="h-auto w-full justify-start gap-1 rounded-xl p-1 sm:w-auto">
          <TabsTrigger value="achievements" className="min-h-10 flex-1 sm:flex-none">Achievements</TabsTrigger>
          <TabsTrigger value="templates" className="min-h-10 flex-1 sm:flex-none">Field templates</TabsTrigger>
        </TabsList>

        <TabsContent value="achievements" className="mt-0">
          <AdminFilterBar>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
              <SelectTrigger aria-label="Filter by status" className="w-full sm:w-48"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ALL}>All statuses</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="press min-h-11" onClick={() => listQuery.refetch()} disabled={listQuery.isRefetching}>
              <RefreshCw className={`mr-2 h-4 w-4 ${listQuery.isRefetching ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </AdminFilterBar>

          {listQuery.isLoading ? (
            <AdminListSkeleton />
          ) : listQuery.isError ? (
            <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Trophy className="h-8 w-8 text-primary" />}
              title="No achievements here"
              description={status === FILTER_ALL ? "Member submissions will appear here for review." : "Nothing with this status. Try another filter."}
              action={status === FILTER_ALL ? undefined : { label: "Show all", onClick: () => setStatus(FILTER_ALL) }}
            />
          ) : (
            <>
              <ul className="space-y-3">
                {rows.map((row, i) => (
                  <li key={row.id} className="rise-in flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-semibold">{row.headline}</p>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">{[row.userName, row.userEmail].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      {chip(row.status)}
                      {rowActions(row)}
                    </div>
                  </li>
                ))}
              </ul>
              {listQuery.data && listQuery.data.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
                  <span>Page {listQuery.data.number + 1} of {listQuery.data.totalPages}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" className="press min-h-11" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Prev</Button>
                    <Button variant="outline" className="press min-h-11" disabled={page + 1 >= listQuery.data.totalPages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="ml-1 h-4 w-4" /></Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="templates" className="mt-0">
          <AdminTemplatesPanel />
        </TabsContent>
      </Tabs>

      <AdminFormSheet
        open={editOpen}
        onOpenChange={(o) => { setEditOpen(o); if (!o) setDetail(null); }}
        title="Edit achievement"
        onSubmit={() => saveMutation.mutate()}
        saving={saveMutation.isPending}
        submitDisabled={!editHeadline.trim() || !!fieldsJsonError}
        dirty={!!detail}
      >
        <section className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="a-head">Headline</Label>
            <Input id="a-head" value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="a-status">Status</Label>
            <Select value={editStatus} onValueChange={setEditStatus}>
              <SelectTrigger id="a-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="a-rej">Rejection reason (optional)</Label>
            <Textarea id="a-rej" value={editRejection} onChange={(e) => setEditRejection(e.target.value)} rows={2} />
          </div>
        </section>
        <section className="space-y-5 border-t border-border pt-5">
          <h3 className="font-semibold">Home marquee</h3>
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border px-4">
            <span className="text-sm font-medium">Show on home marquee</span>
            <input type="checkbox" className="h-5 w-5 accent-primary" checked={editMarqueeEnabled} onChange={(e) => setEditMarqueeEnabled(e.target.checked)} />
          </label>
          <div className="space-y-2">
            <Label htmlFor="a-ms">Starts (optional)</Label>
            <Input id="a-ms" type="datetime-local" value={editMarqueeStart} onChange={(e) => setEditMarqueeStart(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="a-me">Ends (optional)</Label>
            <Input id="a-me" type="datetime-local" value={editMarqueeEnd} onChange={(e) => setEditMarqueeEnd(e.target.value)} />
          </div>
        </section>
        <section className="space-y-2 border-t border-border pt-5">
          <Label htmlFor="a-json">Fields (advanced, JSON)</Label>
          <Textarea id="a-json" value={editFieldsJson} onChange={(e) => setEditFieldsJson(e.target.value)} rows={8} className="font-mono text-sm" aria-invalid={!!fieldsJsonError} />
          {fieldsJsonError ? <p role="alert" className="text-sm text-destructive">{fieldsJsonError}</p> : <p className="text-sm text-muted-foreground">The details the member filled in. Edit only to correct mistakes.</p>}
        </section>
        <div className="border-t border-border pt-4">
          <Button type="button" variant="outline" className="press min-h-11 w-full text-destructive sm:w-auto" onClick={askDelete} disabled={deleteMutation.isPending || !detail}>
            {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Delete achievement
          </Button>
        </div>
      </AdminFormSheet>

      <AdminFormSheet
        open={approveOpen}
        onOpenChange={(o) => { setApproveOpen(o); if (!o) setDetail(null); }}
        title="Approve and schedule marquee"
        description={detail?.headline}
        onSubmit={() => approveMutation.mutate()}
        saving={approveMutation.isPending}
        submitLabel="Approve"
      >
        <div className="space-y-2">
          <Label htmlFor="a-days">Show on home marquee for (days)</Label>
          <Input id="a-days" type="number" inputMode="numeric" min={1} max={30} value={marqueeDays} onChange={(e) => setMarqueeDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} />
          <p className="text-sm text-muted-foreground">Counted from now. Between 1 and 30 days.</p>
        </div>
      </AdminFormSheet>

      <AdminFormSheet
        open={rejectOpen}
        onOpenChange={(o) => { setRejectOpen(o); if (!o) setDetail(null); }}
        title="Reject achievement"
        description={detail?.headline}
        onSubmit={() => rejectMutation.mutate()}
        saving={rejectMutation.isPending}
        submitLabel="Reject"
        submitDisabled={!rejectReason.trim()}
        dirty={!!rejectReason.trim()}
      >
        <div className="space-y-2">
          <Label htmlFor="a-reason">Reason</Label>
          <Textarea id="a-reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={4} placeholder="e.g. The certificate photo is unreadable" />
          <p className="text-sm text-muted-foreground">The member will see this reason.</p>
        </div>
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}

function AdminTemplatesPanel() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const q = useQuery({
    queryKey: ["admin", "achievement-templates"],
    queryFn: () => adminAchieversApi.listTemplates(false),
  });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [schema, setSchema] = useState(
    '[\n  { "type": "TEXT", "label": "Award / title" },\n  { "type": "DATE", "label": "Date" },\n  { "type": "LONG_TEXT", "label": "Details" }\n]',
  );

  let schemaError: string | null = null;
  try {
    if (!Array.isArray(JSON.parse(schema))) schemaError = "Schema must be a JSON list.";
  } catch {
    schemaError = "This is not valid JSON.";
  }

  const createMut = useMutation({
    mutationFn: () => adminAchieversApi.createTemplate({ name: name.trim(), schemaJson: schema }),
    onSuccess: () => {
      toast.success("Template created");
      setName("");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["admin", "achievement-templates"] });
      qc.invalidateQueries({ queryKey: ["achievers", "field-templates"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => adminAchieversApi.deleteTemplate(id),
    onSuccess: () => {
      toast.success("Template removed");
      qc.invalidateQueries({ queryKey: ["admin", "achievement-templates"] });
      qc.invalidateQueries({ queryKey: ["achievers", "field-templates"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const askDelete = async (t: AchievementFieldTemplateDto) => {
    const ok = await confirm({ title: `Remove "${t.name}"?`, description: "Members will no longer see this layout.", confirmLabel: "Remove", destructive: true });
    if (ok) delMut.mutate(t.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Reusable layouts members pick when submitting an achievement. Types: TEXT, LONG_TEXT, DATE, LINK, IMAGE.</p>
        <Button className="press min-h-11 shrink-0" onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" /> New template</Button>
      </div>

      {q.isLoading ? (
        <AdminListSkeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : (q.data ?? []).length === 0 ? (
        <EmptyState icon="file" title="No templates yet" description="Create a layout so members can submit achievements with the right fields." action={{ label: "New template", onClick: () => setOpen(true) }} />
      ) : (
        <ul className="space-y-2">
          {(q.data ?? []).map((t: AchievementFieldTemplateDto) => (
            <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 pl-4">
              <div className="min-w-0">
                <p className="truncate font-medium">{t.name}</p>
                <StatusChip label={t.active ? "Active" : "Inactive"} tone={t.active ? "success" : "neutral"} className="mt-1" />
              </div>
              <Button variant="outline" size="icon" className="press h-11 w-11 shrink-0 text-destructive" aria-label={`Remove ${t.name}`} disabled={delMut.isPending} onClick={() => askDelete(t)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <AdminFormSheet
        open={open}
        onOpenChange={setOpen}
        title="New field template"
        onSubmit={() => createMut.mutate()}
        saving={createMut.isPending}
        dirty={!!name.trim()}
        submitLabel="Create template"
        submitDisabled={!name.trim() || !!schemaError}
      >
        <div className="space-y-2">
          <Label htmlFor="t-name">Template name</Label>
          <Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sports achievement" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="t-schema">Fields (JSON list)</Label>
          <Textarea id="t-schema" value={schema} onChange={(e) => setSchema(e.target.value)} rows={8} className="font-mono text-sm" aria-invalid={!!schemaError} />
          {schemaError ? <p role="alert" className="text-sm text-destructive">{schemaError}</p> : <p className="text-sm text-muted-foreground">Each item needs a type and a label, with no values.</p>}
        </div>
      </AdminFormSheet>
      {confirmDialog}
    </div>
  );
}
