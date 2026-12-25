import { useEffect, useRef, useState } from "react";
import { FileText, ImagePlus, Loader2, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

export type UploadKind = "image" | "video" | "file";

/** Limits match the backend upload endpoint: images 15 MB, video 60 MB, other 25 MB. */
export const UPLOAD_LIMITS: Record<UploadKind, number> = {
  image: 15 * 1024 * 1024,
  video: 60 * 1024 * 1024,
  file: 25 * 1024 * 1024,
};

export function validateUpload(file: File, kind: UploadKind): string | null {
  if (kind === "image" && !file.type.startsWith("image/")) return "Please choose an image file (JPG, PNG, WebP).";
  if (kind === "video" && !file.type.startsWith("video/")) return "Please choose a video file.";
  const max = UPLOAD_LIMITS[kind];
  if (file.size > max) return `File is too large. The limit is ${Math.round(max / 1024 / 1024)} MB.`;
  return null;
}

interface Props {
  id: string;
  label: string;
  helper?: string;
  kind?: UploadKind;
  accept?: string;
  /** Current stored URL (shown as preview). */
  value?: string | null;
  /** Upload the validated file and resolve with its public URL. */
  onUpload: (file: File) => Promise<string>;
  onChange: (url: string) => void;
  required?: boolean;
  className?: string;
}

/** Upload control with preview, size/type validation, busy and error states. */
export function AdminFileField({ id, label, helper, kind = "image", accept, value, onUpload, onChange, required, className }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<string | null>(null);

  useEffect(() => () => { if (local) URL.revokeObjectURL(local); }, [local]);

  const pick = async (file?: File) => {
    if (!file) return;
    const problem = validateUpload(file, kind);
    if (problem) { setError(problem); return; }
    setError(null);
    if (kind === "image") setLocal(URL.createObjectURL(file));
    setBusy(true);
    try {
      onChange(await onUpload(file));
    } catch (err) {
      setError(friendlyErrorText(err));
      setLocal(null);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const preview = local ?? value ?? null;
  const defaultAccept = accept ?? (kind === "image" ? "image/*" : kind === "video" ? "video/*" : undefined);
  const limitText = `Max ${Math.round(UPLOAD_LIMITS[kind] / 1024 / 1024)} MB`;

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}{required ? "" : " (optional)"}</Label>
      <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-input bg-card p-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Uploading" /> :
            preview && kind === "image" ? <img src={preview} alt="Selected preview" className="h-full w-full object-cover" /> :
            preview && kind === "video" ? <Video className="h-6 w-6" aria-hidden /> :
            preview ? <FileText className="h-6 w-6" aria-hidden /> :
            <ImagePlus className="h-6 w-6" aria-hidden />}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <Button type="button" variant="outline" className="press min-h-11" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? "Uploading…" : preview ? "Replace" : "Choose file"}
          </Button>
          {preview && !busy && (
            <Button type="button" variant="ghost" className="press min-h-11 text-destructive" onClick={() => { setLocal(null); onChange(""); }} aria-label={`Remove ${label}`}>
              <Trash2 className="mr-1 h-4 w-4" aria-hidden /> Remove
            </Button>
          )}
        </div>
        <input id={id} ref={inputRef} type="file" accept={defaultAccept} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">{helper ? `${helper} ` : ""}{limitText}.</p>}
    </div>
  );
}
