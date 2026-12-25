import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, FileText, Loader2, Pencil, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { adminCloudApi, adminExamApi, type ExamDocumentDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { formatFileSize } from "@/components/dialogs/ExamDocumentsList";

const MAX_DOCS = 10;
const MAX_BYTES = 25 * 1024 * 1024;

export function AdminExamDocuments({ examId }: { examId: string }) {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const queryKey = ["admin", "exams", "documents", examId];
  const { data: docs = [], isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey,
    queryFn: () => adminExamApi.listDocuments(examId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ["admin", "exams"] });
  };

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => adminExamApi.renameDocument(examId, id, title),
    onSuccess: () => { setEditingId(null); refresh(); toast.success("Title updated"); },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminExamApi.deleteDocument(examId, id),
    onSuccess: () => { refresh(); toast.success("Document removed"); },
    onError: (e) => toast.error(friendlyErrorText(e)),
    onSettled: () => setDeletingId(null),
  });

  const askDelete = async (d: ExamDocumentDto) => {
    const ok = await confirm({
      title: "Delete this document?",
      description: `"${d.title}" will be removed from this exam. Members will no longer be able to view or download it.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(d.id);
    deleteMutation.mutate(d.id);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (docs.length + list.length > MAX_DOCS) {
      toast.error(`An exam can have at most ${MAX_DOCS} PDF documents.`);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setUploading(true);
    let added = 0;
    for (const file of list) {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) { toast.error(`${file.name}: only PDF files are allowed.`); continue; }
      if (file.size > MAX_BYTES) { toast.error(`${file.name} is too large. The limit is 25 MB.`); continue; }
      try {
        const { url } = await adminCloudApi.uploadToFolder("exam-documents", file);
        await adminExamApi.addDocument(examId, {
          title: file.name.replace(/\.pdf$/i, "").slice(0, 255) || "Document",
          url,
          fileName: file.name.slice(0, 255),
          sizeBytes: file.size,
        });
        added += 1;
      } catch (e) {
        toast.error(`${file.name}: ${friendlyErrorText(e)}`);
      }
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (added > 0) {
      refresh();
      toast.success(added === 1 ? "Document added" : `${added} documents added`);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5" aria-labelledby="exam-docs-title">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="exam-docs-title" className="flex items-center gap-2 text-base font-semibold">
            <FileText className="h-5 w-5 text-primary" aria-hidden /> PDF documents
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            PDF only, up to 25 MB each, at most {MAX_DOCS} per exam ({docs.length} of {MAX_DOCS} used). Members can view and download these.
          </p>
        </div>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="sr-only" aria-label="Choose PDF files" onChange={(e) => handleFiles(e.target.files)} />
        <Button type="button" variant="outline" className="press min-h-11 shrink-0" disabled={uploading || docs.length >= MAX_DOCS} onClick={() => fileRef.current?.click()}>
          {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Upload className="mr-2 h-4 w-4" aria-hidden />}
          {uploading ? "Uploading…" : "Upload PDF"}
        </Button>
      </div>
      {docs.length >= MAX_DOCS && <p className="mb-2 text-sm text-muted-foreground">Limit reached. Delete a document to upload another.</p>}

      {isLoading ? (
        <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
      ) : isError ? (
        <ErrorState compact error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : docs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center">
          <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium">No documents attached yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload syllabus, notices or past papers as PDF.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-3">
              <FileText className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
              <div className="min-w-0 flex-1 basis-40">
                {editingId === d.id ? (
                  <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={255} aria-label="Document title" autoFocus />
                ) : (
                  <p className="truncate text-sm font-medium">{d.title}</p>
                )}
                <p className="truncate text-xs text-muted-foreground">
                  {d.fileName}{formatFileSize(d.sizeBytes) ? ` · ${formatFileSize(d.sizeBytes)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {editingId === d.id ? (
                  <>
                    <Button type="button" size="icon" variant="ghost" className="press h-11 w-11" disabled={!editTitle.trim() || renameMutation.isPending} onClick={() => renameMutation.mutate({ id: d.id, title: editTitle.trim() })} aria-label="Save title">
                      {renameMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="press h-11 w-11" onClick={() => setEditingId(null)} aria-label="Cancel rename"><X className="h-4 w-4" /></Button>
                  </>
                ) : (
                  <>
                    <Button asChild size="icon" variant="ghost" className="press h-11 w-11">
                      <a href={d.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${d.title}`}><ExternalLink className="h-4 w-4" /></a>
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="press h-11 w-11" onClick={() => { setEditingId(d.id); setEditTitle(d.title); }} aria-label={`Rename ${d.title}`}><Pencil className="h-4 w-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="press h-11 w-11 text-destructive" disabled={deletingId === d.id} onClick={() => askDelete(d)} aria-label={`Delete ${d.title}`}>
                      {deletingId === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
    </section>
  );
}
