import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileUp, Globe, Loader2, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cloudApi, documentsApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { DOC_CATEGORIES, docKind, formatFileSize, validateDocFile } from "./doc-utils";
import { FileTile } from "./DocumentParts";

type Visibility = "PUBLIC" | "PRIVATE";

export function UploadDocumentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(DOC_CATEGORIES[0].id);
  const [visibility, setVisibility] = useState<Visibility>("PUBLIC");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setCategory(DOC_CATEGORIES[0].id);
    setVisibility("PUBLIC");
    setFile(null);
    setFileError(null);
    setSubmitted(false);
  };

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a file first.");
      const { url } = await cloudApi.uploadDocument(file);
      return documentsApi.create({
        title: title.trim(),
        description: description.trim() || undefined,
        fileUrl: url,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || null,
        category,
        visibility,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast({
        title: "Document uploaded",
        description: "It is waiting for admin review. You can follow its status in My documents.",
      });
      onOpenChange(false);
      reset();
    },
    onError: (err) => toast({ title: "Upload failed", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!f) return;
    const err = validateDocFile(f);
    setFileError(err);
    setFile(err ? null : f);
  };

  const titleError = submitted && !title.trim() ? "Enter a title." : null;
  const fileMissing = submitted && !file && !fileError ? "Choose a file to upload." : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!title.trim() || !file) return;
    upload.mutate();
  };

  const busy = upload.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
          <DialogDescription>Admins review every upload before it is listed.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <Label htmlFor="doc-title">Title</Label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Membership form 2027"
              aria-invalid={!!titleError}
              maxLength={200}
            />
            {titleError && <p role="alert" className="text-sm text-destructive">{titleError}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-desc">Description (optional)</Label>
            <Input id="doc-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Fill and submit at the office" maxLength={500} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-category">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="doc-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOC_CATEGORIES.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label id="doc-vis-label">Who can see it</Label>
            <div role="radiogroup" aria-labelledby="doc-vis-label" className="grid grid-cols-2 gap-3">
              {([
                { v: "PUBLIC", label: "Everyone", hint: "Listed after approval", icon: Globe },
                { v: "PRIVATE", label: "Only me", hint: "Still reviewed by admins", icon: Lock },
              ] as const).map(({ v, label, hint, icon: Icon }) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={visibility === v}
                  onClick={() => setVisibility(v)}
                  className={cn(
                    "press min-h-[72px] rounded-xl border-[1.5px] p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    visibility === v ? "border-primary bg-primary/5" : "border-input bg-card",
                  )}
                >
                  <Icon className={cn("mb-1 h-4 w-4", visibility === v ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-muted-foreground">{hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-file">File</Label>
            <input
              ref={inputRef}
              id="doc-file"
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.rtf,.csv,image/*"
              onChange={onPick}
              aria-invalid={!!(fileError || fileMissing)}
            />
            {file ? (
              <div className="flex items-center gap-3 rounded-xl border border-input bg-card p-3">
                <FileTile kind={docKind({ fileName: file.name, fileType: file.type, fileUrl: "" })} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  aria-label="Remove selected file"
                  disabled={busy}
                  onClick={() => setFile(null)}
                  className="press flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="doc-file"
                className="press flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-card text-sm font-medium text-primary focus-within:ring-2 focus-within:ring-ring"
              >
                <FileUp className="h-5 w-5" aria-hidden />
                Choose a file
              </label>
            )}
            <p className="text-xs text-muted-foreground">PDF, Office documents or images. Images up to 15 MB, other files up to 25 MB.</p>
            {(fileError || fileMissing) && <p role="alert" className="text-sm text-destructive">{fileError || fileMissing}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" className="press" disabled={busy} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="press gap-2" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {busy ? "Uploading" : "Upload"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
