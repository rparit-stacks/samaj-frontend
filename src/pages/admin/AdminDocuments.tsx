import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminFilterBar, AdminFormSheet, AdminListSkeleton, AdminPageHeader, StatusChip } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import { FileText, CheckCircle, XCircle, Loader2, ExternalLink, Pencil, Trash2, User, Download } from "lucide-react";
import { adminDocumentsApi, type DocumentDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { toast } from "sonner";
import { UserQuickProfileDialog } from "@/components/admin/UserQuickProfileDialog";

function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatBytes(n: number | null | undefined) {
  if (n == null || n <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

type ApprovedFilter = "all" | "pending" | "approved";

export default function AdminDocuments() {
  const queryClient = useQueryClient();
  const [rejectDoc, setRejectDoc] = useState<DocumentDto | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [approvedFilter, setApprovedFilter] = useState<ApprovedFilter>("pending");

  const [detailDoc, setDetailDoc] = useState<DocumentDto | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editVisibility, setEditVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [editApproved, setEditApproved] = useState(false);
  const [editRejection, setEditRejection] = useState("");

  const approvedParam =
    approvedFilter === "all" ? undefined : approvedFilter === "approved";

  const pendingQ = useQuery({
    queryKey: ["admin", "documents", "pending"],
    queryFn: adminDocumentsApi.listPending,
  });

  const libraryQ = useQuery({
    queryKey: ["admin", "documents", "all", { q, category, approvedFilter }],
    queryFn: () =>
      adminDocumentsApi.list({
        q: q.trim() || undefined,
        category: category.trim() || undefined,
        approved: approvedParam,
      }),
  });

  const pending = pendingQ.data ?? [];
  const library = libraryQ.data ?? [];
  const [tab, setTab] = useState<"pending" | "library">("pending");
  const { confirm, confirmDialog } = useConfirm();

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminDocumentsApi.setApproval(id, true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "documents"] });
      toast.success("Document approved");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      adminDocumentsApi.setApproval(id, false, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "documents"] });
      setRejectDoc(null);
      setRejectReason("");
      toast.success("Document rejected");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const updateMutation = useMutation({
    mutationFn: (p: { id: string; body: Parameters<typeof adminDocumentsApi.update>[1] }) =>
      adminDocumentsApi.update(p.id, p.body),
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "documents"] });
      setEditOpen(false);
      setDetailDoc(doc);
      setDetailOpen(true);
      toast.success("Document updated");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminDocumentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "documents"] });
      setDetailOpen(false);
      setDetailDoc(null);
      toast.success("Document deleted");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const handleReject = () => {
    if (!rejectDoc) return;
    rejectMutation.mutate({ id: rejectDoc.id, reason: rejectReason.trim() || "Not approved." });
  };

  const openEdit = (doc: DocumentDto) => {
    setDetailDoc(doc);
    setEditTitle(doc.title);
    setEditDescription(doc.description ?? "");
    setEditCategory(doc.category);
    setEditVisibility(doc.visibility);
    setEditApproved(doc.approved);
    setEditRejection(doc.rejectionReason ?? "");
    setDetailOpen(false);
    setEditOpen(true);
  };

  const askDelete = async (doc: DocumentDto) => {
    const ok = await confirm({
      title: "Delete this document?",
      description: `"${doc.title}" will be removed and unlinked from the library. This cannot be undone.`,
      confirmLabel: "Delete document",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(doc.id);
  };

  const saveEdit = () => {
    if (!detailDoc) return;
    updateMutation.mutate({
      id: detailDoc.id,
      body: {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        category: editCategory.trim(),
        visibility: editVisibility,
        approved: editApproved,
        rejectionReason: editApproved ? null : editRejection.trim() || null,
      },
    });
  };

  const openDetail = (doc: DocumentDto) => {
    setDetailDoc(doc);
    setDetailOpen(true);
  };

  const DocCard = ({ doc, actions }: { doc: DocumentDto; actions?: React.ReactNode }) => (
    <li className="rise-in flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <button type="button" onClick={() => openDetail(doc)} className="press-sm flex min-h-11 items-start gap-3 text-left">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileText className="h-5 w-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{doc.title}</span>
          <span className="block truncate text-sm text-muted-foreground">{[doc.category, formatDate(doc.createdAt), doc.fileName].filter(Boolean).join(" · ")}</span>
        </span>
        <StatusChip label={doc.approved ? "Approved" : "Pending"} tone={doc.approved ? "success" : "warning"} />
      </button>
      {actions}
    </li>
  );

  const retryProps = (q: typeof pendingQ) => ({ error: q.error, onRetry: () => q.refetch(), retrying: q.isRefetching });

  return (
    <AdminLayout>
      <AdminPageHeader title="Documents" description="Approve uploads, search the library, edit details or remove files." />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "pending" | "library")}>
        <TabsList className="mb-4 grid h-12 w-full max-w-md grid-cols-2">
          <TabsTrigger value="pending" className="min-h-10">Pending{pendingQ.data ? ` (${pending.length})` : ""}</TabsTrigger>
          <TabsTrigger value="library" className="min-h-10">All documents</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "pending" ? (
        pendingQ.isLoading ? <AdminListSkeleton rows={4} /> :
        pendingQ.isError ? <ErrorState {...retryProps(pendingQ)} /> :
        pending.length === 0 ? (
          <EmptyState icon="file" title="Nothing waiting for approval" description="New uploads from members will appear here for review. You can browse everything in All documents." action={{ label: "Browse all documents", onClick: () => setTab("library") }} />
        ) : (
          <ul className="space-y-3">
            {pending.map((doc) => {
              const busy = approveMutation.isPending && approveMutation.variables === doc.id;
              return (
                <DocCard key={doc.id} doc={doc} actions={
                  <div className="grid grid-cols-2 gap-2">
                    <Button className="press min-h-11 bg-success text-success-foreground hover:bg-success/90" onClick={() => approveMutation.mutate(doc.id)} disabled={busy}>
                      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle className="mr-2 h-4 w-4" aria-hidden />}Approve
                    </Button>
                    <Button variant="outline" className="press min-h-11 text-destructive" onClick={() => { setRejectDoc(doc); setRejectReason(""); }}>
                      <XCircle className="mr-2 h-4 w-4" aria-hidden />Reject
                    </Button>
                  </div>
                } />
              );
            })}
          </ul>
        )
      ) : (
        <>
          <AdminFilterBar search={q} onSearchChange={setQ} searchPlaceholder="Search title, description or file name">
            <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category, e.g. legal" aria-label="Filter by category" className="sm:w-44" />
            <Select value={approvedFilter} onValueChange={(v) => setApprovedFilter(v as ApprovedFilter)}>
              <SelectTrigger aria-label="Approval filter" className="sm:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending only</SelectItem>
                <SelectItem value="approved">Approved only</SelectItem>
              </SelectContent>
            </Select>
          </AdminFilterBar>
          {libraryQ.isLoading ? <AdminListSkeleton rows={6} /> :
           libraryQ.isError ? <ErrorState {...retryProps(libraryQ)} /> :
           library.length === 0 ? (
            <EmptyState icon="search" title="No documents match your filters" description="Try a different search or approval filter." action={{ label: "Reset filters", onClick: () => { setQ(""); setCategory(""); setApprovedFilter("all"); } }} />
           ) : (
            <>
              <ul className="space-y-3 md:hidden">{library.map((doc) => <DocCard key={doc.id} doc={doc} />)}</ul>
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left text-muted-foreground">
                      <th className="p-3 font-medium">Title</th>
                      <th className="p-3 font-medium">Category</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Uploaded</th>
                      <th className="p-3 font-medium"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {library.map((doc) => (
                      <tr key={doc.id} className="border-b border-border/60 last:border-0">
                        <td className="p-3">
                          <button type="button" className="line-clamp-2 text-left font-medium hover:underline" onClick={() => openDetail(doc)}>{doc.title}</button>
                          <p className="max-w-[260px] truncate text-xs text-muted-foreground">{doc.fileName}</p>
                        </td>
                        <td className="p-3 text-muted-foreground">{doc.category}</td>
                        <td className="p-3"><StatusChip label={doc.approved ? "Approved" : "Pending"} tone={doc.approved ? "success" : "warning"} /></td>
                        <td className="whitespace-nowrap p-3 text-muted-foreground">{formatDate(doc.createdAt)}</td>
                        <td className="p-3 text-right"><Button size="sm" variant="outline" className="press" onClick={() => openDetail(doc)}>Open</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
           )}
        </>
      )}

      <AdminFormSheet
        open={!!rejectDoc}
        onOpenChange={(o) => !o && setRejectDoc(null)}
        title="Reject document"
        description={rejectDoc?.title}
        onSubmit={handleReject}
        submitLabel="Reject document"
        saving={rejectMutation.isPending}
        dirty={rejectReason.trim().length > 0}
      >
        <div className="space-y-2">
          <Label htmlFor="rej-reason">Reason (optional)</Label>
          <Input id="rej-reason" placeholder="e.g. Wrong category" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          <p className="text-sm text-muted-foreground">Shown to the uploader. If left empty, "Not approved." is sent.</p>
        </div>
      </AdminFormSheet>

      <ResponsiveSheet open={detailOpen} onOpenChange={(o) => { setDetailOpen(o); if (!o) setDetailDoc(null); }} title="Document details">
        {detailDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <StatusChip label={detailDoc.category} tone="neutral" />
              <StatusChip label={detailDoc.visibility === "PUBLIC" ? "Public" : "Private"} tone="info" />
              <StatusChip label={detailDoc.approved ? "Approved" : "Pending"} tone={detailDoc.approved ? "success" : "warning"} />
            </div>
            <div>
              <h3 className="font-semibold">{detailDoc.title}</h3>
              {detailDoc.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{detailDoc.description}</p>}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">File</dt><dd className="truncate font-medium">{detailDoc.fileName}</dd></div>
              <div><dt className="text-muted-foreground">Size / type</dt><dd className="font-medium">{[formatBytes(detailDoc.fileSize), detailDoc.fileType].filter(Boolean).join(" · ")}</dd></div>
              <div><dt className="text-muted-foreground">Downloads</dt><dd className="flex items-center gap-1 font-medium"><Download className="h-3 w-3" aria-hidden />{detailDoc.downloadCount}</dd></div>
              <div><dt className="text-muted-foreground">Uploaded</dt><dd className="font-medium">{formatDate(detailDoc.createdAt)}</dd></div>
            </dl>
            {detailDoc.rejectionReason && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm"><span className="font-medium">Rejection reason: </span>{detailDoc.rejectionReason}</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline" className="press min-h-11"><a href={detailDoc.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" aria-hidden />Open file</a></Button>
              <Button variant="outline" className="press min-h-11" onClick={() => setProfileUserId(detailDoc.createdBy)}><User className="mr-2 h-4 w-4" aria-hidden />Uploader</Button>
              <Button className="press min-h-11" onClick={() => openEdit(detailDoc)}><Pencil className="mr-2 h-4 w-4" aria-hidden />Edit</Button>
              <Button variant="outline" className="press min-h-11 text-destructive" disabled={deleteMutation.isPending} onClick={() => askDelete(detailDoc)}>
                {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="mr-2 h-4 w-4" aria-hidden />}Delete
              </Button>
            </div>
          </div>
        )}
      </ResponsiveSheet>

      <AdminFormSheet
        open={editOpen}
        onOpenChange={(o) => { setEditOpen(o); if (!o && detailDoc) setDetailOpen(true); }}
        title="Edit document"
        onSubmit={saveEdit}
        saving={updateMutation.isPending}
        dirty={!!detailDoc && (editTitle !== detailDoc.title || editDescription !== (detailDoc.description ?? "") || editCategory !== detailDoc.category || editVisibility !== detailDoc.visibility || editApproved !== detailDoc.approved || editRejection !== (detailDoc.rejectionReason ?? ""))}
        submitDisabled={!editTitle.trim() || !editCategory.trim()}
      >
        <div className="space-y-2">
          <Label htmlFor="d-title">Title</Label>
          <Input id="d-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} aria-invalid={!editTitle.trim()} />
          {!editTitle.trim() && <p role="alert" className="text-sm text-destructive">Title is required.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-desc">Description (optional)</Label>
          <Textarea id="d-desc" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-cat">Category</Label>
          <Input id="d-cat" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} aria-invalid={!editCategory.trim()} />
          {!editCategory.trim() && <p role="alert" className="text-sm text-destructive">Category is required.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-vis">Visibility</Label>
          <Select value={editVisibility} onValueChange={(v) => setEditVisibility(v as "PUBLIC" | "PRIVATE")}>
            <SelectTrigger id="d-vis"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="PUBLIC">Public</SelectItem>
              <SelectItem value="PRIVATE">Private</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
          <div>
            <Label htmlFor="d-appr">Approved</Label>
            <p className="text-sm text-muted-foreground">Public listings need approval.</p>
          </div>
          <Switch id="d-appr" checked={editApproved} onCheckedChange={setEditApproved} />
        </div>
        {!editApproved && (
          <div className="space-y-2">
            <Label htmlFor="d-rej">Rejection reason (optional)</Label>
            <Input id="d-rej" value={editRejection} onChange={(e) => setEditRejection(e.target.value)} />
            <p className="text-sm text-muted-foreground">A note for the uploader.</p>
          </div>
        )}
      </AdminFormSheet>

      <UserQuickProfileDialog open={!!profileUserId} onOpenChange={(o) => !o && setProfileUserId(null)} userId={profileUserId} />
      {confirmDialog}
    </AdminLayout>
  );
}
