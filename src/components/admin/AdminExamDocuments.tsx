import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2, Pencil, Trash2, Upload, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { adminCloudApi, adminExamApi, type ExamDocumentDto } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { formatFileSize } from "@/components/dialogs/ExamDocumentsList";

const MAX_DOCS = 10;
const MAX_BYTES = 25 * 1024 * 1024;

export function AdminExamDocuments({ examId }: { examId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [toDelete, setToDelete] = useState<ExamDocumentDto | null>(null);

  const queryKey = ["admin", "exams", "documents", examId];
  const { data: docs = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => adminExamApi.listDocuments(examId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ["admin", "exams"] });
  };

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      adminExamApi.renameDocument(examId, id, title),
    onSuccess: () => {
      setEditingId(null);
      refresh();
      toast({ title: "Title updated" });
    },
    onError: (e) =>
      toast({
        title: "Could not rename",
        description: e instanceof Error ? e.message : "Try again",
        variant: "destructive",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminExamApi.deleteDocument(examId, id),
    onSuccess: () => {
      setToDelete(null);
      refresh();
      toast({ title: "Document removed" });
    },
    onError: (e) =>
      toast({
        title: "Could not delete",
        description: e instanceof Error ? e.message : "Try again",
        variant: "destructive",
      }),
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (docs.length + list.length > MAX_DOCS) {
      toast({
        title: "Too many documents",
        description: `An exam can have at most ${MAX_DOCS} PDF documents.`,
        variant: "destructive",
      });
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setUploading(true);
    let added = 0;
    for (const file of list) {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        toast({ title: `${file.name}: only PDF files are allowed`, variant: "destructive" });
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast({ title: `${file.name} is too large`, description: "Maximum size is 25 MB.", variant: "destructive" });
        continue;
      }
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
        toast({
          title: `Failed to add ${file.name}`,
          description: e instanceof Error ? e.message : "Try again",
          variant: "destructive",
        });
      }
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (added > 0) {
      refresh();
      toast({ title: added === 1 ? "Document added" : `${added} documents added` });
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Documents (PDF)
        </CardTitle>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading || docs.length >= MAX_DOCS}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
            {uploading ? "Uploading..." : "Upload PDF"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-slate-500">
          PDF only, up to 25 MB each, max {MAX_DOCS} per exam. Users can view and download these.
        </p>
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading...</p>
        ) : docs.length === 0 ? (
          <p className="text-sm text-slate-500 py-2">No documents attached yet.</p>
        ) : (
          docs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 rounded-lg border p-2">
              <FileText className="h-5 w-5 text-red-500 shrink-0" />
              <div className="min-w-0 flex-1">
                {editingId === d.id ? (
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    maxLength={255}
                    className="h-8"
                    autoFocus
                  />
                ) : (
                  <p className="text-sm font-medium truncate">{d.title}</p>
                )}
                <p className="text-xs text-slate-500 truncate">
                  {d.fileName}
                  {formatFileSize(d.sizeBytes) ? ` · ${formatFileSize(d.sizeBytes)}` : ""}
                </p>
              </div>
              {editingId === d.id ? (
                <>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={!editTitle.trim() || renameMutation.isPending}
                    onClick={() => renameMutation.mutate({ id: d.id, title: editTitle.trim() })}
                    aria-label="Save title"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancel"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => {
                      setEditingId(d.id);
                      setEditTitle(d.title);
                    }}
                    aria-label="Edit title"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-600"
                    onClick={() => setToDelete(d)}
                    aria-label="Delete document"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          ))
        )}
      </CardContent>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete document?</AlertDialogTitle>
          <AlertDialogDescription>
            "{toDelete?.title}" will be removed from this exam. Users will no longer be able to view or download it.
          </AlertDialogDescription>
          <div className="flex justify-end gap-3">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDelete && deleteMutation.mutate(toDelete.id)}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
