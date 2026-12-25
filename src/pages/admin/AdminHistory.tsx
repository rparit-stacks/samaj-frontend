import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, History, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, AdminFileField } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminHistoryApi, adminCloudApi, type HistoryDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

const TYPE_OPTIONS = ["FOUNDING", "MILESTONE", "ELECTION", "EVENT", "AWARD", "RENOVATION", "CULTURAL", "SOCIAL", "OTHER"];
const ALL_TYPES = "__all__";

function formatLocalDate(d: string | null | undefined) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

function emptyForm() {
  return { title: "", type: "MILESTONE", date: "", time: "", location: "", description: "", imageUrl: "" };
}
type FormState = ReturnType<typeof emptyForm>;

function toPayload(form: FormState) {
  return {
    title: form.title.trim(),
    type: form.type,
    date: form.date,
    time: form.time.trim() || null,
    location: form.location.trim(),
    description: form.description.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
  };
}

function validate(f: FormState): Partial<Record<keyof FormState, string>> {
  const e: Partial<Record<keyof FormState, string>> = {};
  if (!f.title.trim()) e.title = "Title is required.";
  if (!f.type.trim()) e.type = "Type is required.";
  if (!f.date) e.date = "Date is required.";
  if (!f.location.trim()) e.location = "Location is required.";
  return e;
}

export default function AdminHistory() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const [page, setPage] = useState(0);
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES);
  const [q, setQ] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<HistoryDto | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const initial = useRef<string>(JSON.stringify(emptyForm()));

  const listQuery = useQuery({
    queryKey: ["admin", "history", page, typeFilter, q, fromDate, toDate],
    queryFn: () =>
      adminHistoryApi.list({
        page,
        size: 20,
        type: typeFilter === ALL_TYPES ? undefined : typeFilter,
        q: q.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
  });

  const onError = (e: unknown) => toast.error(friendlyErrorText(e));

  const createMutation = useMutation({
    mutationFn: () => adminHistoryApi.create(toPayload(form)),
    onSuccess: () => {
      toast.success("History entry created");
      qc.invalidateQueries({ queryKey: ["admin", "history"] });
      setCreateOpen(false);
      setForm(emptyForm());
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editTarget) return Promise.resolve(null as unknown as HistoryDto);
      return adminHistoryApi.update(editTarget.id, toPayload(form));
    },
    onSuccess: () => {
      toast.success("History entry updated");
      qc.invalidateQueries({ queryKey: ["admin", "history"] });
      setEditTarget(null);
    },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminHistoryApi.delete(id),
    onSuccess: () => {
      toast.success("History entry deleted");
      qc.invalidateQueries({ queryKey: ["admin", "history"] });
    },
    onError,
  });

  const openCreate = () => {
    const f = emptyForm();
    initial.current = JSON.stringify(f);
    setForm(f);
    setErrors({});
    setCreateOpen(true);
  };

  const openEdit = (h: HistoryDto) => {
    const f: FormState = {
      title: h.title, type: h.type, date: h.date, time: h.time ?? "", location: h.location,
      description: h.description ?? "", imageUrl: h.imageUrl ?? "",
    };
    initial.current = JSON.stringify(f);
    setForm(f);
    setErrors({});
    setEditTarget(h);
  };

  const askDelete = async (h: HistoryDto) => {
    if (await confirm({ title: "Delete this entry?", description: `"${h.title}" will be permanently removed. This cannot be undone.`, confirmLabel: "Delete", destructive: true })) {
      deleteMutation.mutate(h.id);
    }
  };

  const submit = (run: () => void) => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length === 0) run();
  };

  const items = listQuery.data?.content ?? [];
  const totalPages = listQuery.data?.totalPages ?? 1;
  const filtersActive = !!q || typeFilter !== ALL_TYPES || !!fromDate || !!toDate;
  const clearFilters = () => { setQ(""); setTypeFilter(ALL_TYPES); setFromDate(""); setToDate(""); setPage(0); };
  const dirty = JSON.stringify(form) !== initial.current;

  const formBody = <HistoryForm form={form} setForm={setForm} errors={errors} />;

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Samaj history"
        description="Chronological log of milestones, events, and founding moments."
        actions={
          <Button className="press min-h-11 gap-1.5" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden /> Add entry
          </Button>
        }
      />

      <AdminFilterBar search={q} onSearchChange={(v) => { setQ(v); setPage(0); }} searchPlaceholder="Search title or location">
        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_TYPES}>All types</SelectItem>
            {TYPE_OPTIONS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="date" aria-label="From date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(0); }} className="w-full sm:w-40" />
        <Input type="date" aria-label="To date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(0); }} className="w-full sm:w-40" />
      </AdminFilterBar>

      {listQuery.isLoading ? (
        <AdminListSkeleton rows={6} />
      ) : listQuery.isError ? (
        <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} retrying={listQuery.isRefetching} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8 text-primary" />}
          title="No history entries found"
          description={filtersActive ? "No entries match your filters." : "Record the first milestone in the Samaj story."}
          action={filtersActive ? { label: "Clear filters", onClick: clearFilters } : { label: "Add entry", onClick: openCreate }}
        />
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="space-y-3 md:hidden">
            {items.map((h) => (
              <li key={h.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="flex gap-3 p-4">
                  {h.imageUrl && <img src={h.imageUrl} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground line-clamp-2">{h.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {formatLocalDate(h.date)}{h.time ? ` · ${h.time}` : ""}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">{h.location}</span>
                    </p>
                    <span className="mt-2 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{h.type}</span>
                  </div>
                </div>
                <div className="flex gap-2 border-t border-border/60 p-3">
                  <Button variant="outline" className="press min-h-11 flex-1 gap-1.5" onClick={() => openEdit(h)}>
                    <Pencil className="h-4 w-4" aria-hidden /> Edit
                  </Button>
                  <Button variant="outline" className="press min-h-11 flex-1 gap-1.5 text-destructive" onClick={() => askDelete(h)} disabled={deleteMutation.isPending}>
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">Title</th>
                  <th scope="col" className="p-3 font-medium">Type</th>
                  <th scope="col" className="p-3 font-medium">Date</th>
                  <th scope="col" className="p-3 font-medium">Location</th>
                  <th scope="col" className="w-28 p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((h) => (
                  <tr key={h.id} className="border-b border-border/60 last:border-0">
                    <td className="p-3">
                      <p className="line-clamp-1 font-medium text-foreground">{h.title}</p>
                      {h.description && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{h.description}</p>}
                    </td>
                    <td className="p-3"><span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{h.type}</span></td>
                    <td className="whitespace-nowrap p-3 text-muted-foreground">{formatLocalDate(h.date)}{h.time ? ` · ${h.time}` : ""}</td>
                    <td className="max-w-[180px] truncate p-3 text-muted-foreground">{h.location}</td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <Button variant="outline" size="icon" className="press h-10 w-10" aria-label={`Edit ${h.title}`} onClick={() => openEdit(h)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="press h-10 w-10 text-destructive" aria-label={`Delete ${h.title}`} onClick={() => askDelete(h)} disabled={deleteMutation.isPending}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Page {(listQuery.data?.number ?? 0) + 1} of {totalPages} · {listQuery.data?.totalElements ?? 0} total</p>
              <div className="flex gap-2">
                <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Previous page" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" className="press min-h-11 min-w-11" aria-label="Next page" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <AdminFormSheet
        open={createOpen}
        onOpenChange={(o) => { setCreateOpen(o); if (!o) setForm(emptyForm()); }}
        title="Add history entry"
        submitLabel="Create entry"
        saving={createMutation.isPending}
        dirty={dirty}
        onSubmit={() => submit(() => createMutation.mutate())}
      >
        {formBody}
      </AdminFormSheet>

      <AdminFormSheet
        open={!!editTarget}
        onOpenChange={(o) => { if (!o) setEditTarget(null); }}
        title="Edit history entry"
        submitLabel="Save changes"
        saving={updateMutation.isPending}
        dirty={dirty}
        onSubmit={() => submit(() => updateMutation.mutate())}
      >
        {formBody}
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}

function HistoryForm({
  form, setForm, errors,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  errors: Partial<Record<keyof FormState, string>>;
}) {
  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const err = (k: keyof FormState) => errors[k] ? <p role="alert" className="text-sm text-destructive">{errors[k]}</p> : null;

  return (
    <>
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="h-title">Title</Label>
          <Input id="h-title" value={form.title} onChange={set("title")} placeholder="e.g. Samaj founded" maxLength={500} aria-invalid={!!errors.title} />
          {err("title")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="h-type">Type</Label>
          <Input
            id="h-type"
            list="admin-history-type-suggestions"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value.slice(0, 64) }))}
            placeholder="e.g. MILESTONE"
            maxLength={64}
            aria-invalid={!!errors.type}
          />
          <datalist id="admin-history-type-suggestions">
            {TYPE_OPTIONS.map((t) => <option key={t} value={t} />)}
          </datalist>
          {errors.type ? err("type") : <p className="text-sm text-muted-foreground">Pick a preset or type your own (up to 64 characters).</p>}
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="h-date">Date</Label>
          <Input id="h-date" type="date" value={form.date} onChange={set("date")} aria-invalid={!!errors.date} />
          {err("date")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="h-time">Time (optional)</Label>
          <Input id="h-time" value={form.time} onChange={set("time")} placeholder="e.g. 10:00 AM" maxLength={32} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="h-loc">Location</Label>
          <Input id="h-loc" value={form.location} onChange={set("location")} placeholder="City or venue" maxLength={500} aria-invalid={!!errors.location} />
          {err("location")}
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="h-desc">Description (optional)</Label>
          <Textarea id="h-desc" value={form.description} onChange={set("description")} placeholder="Brief summary of the event or milestone" rows={4} />
        </div>
        <AdminFileField
          id="h-image"
          label="Photo"
          helper="Optional photo for this entry."
          value={form.imageUrl}
          onUpload={async (file) => (await adminCloudApi.uploadToFolder("history", file)).url}
          onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
        />
      </div>
    </>
  );
}
