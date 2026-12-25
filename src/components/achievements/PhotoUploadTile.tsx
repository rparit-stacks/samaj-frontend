import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, X } from "lucide-react";
import { cloudApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

const MAX_MB = 15;

interface Props {
  id: string;
  value: string;
  onChange: (url: string) => void;
  onBusyChange?: (busy: boolean) => void;
  invalid?: boolean;
}

/** Image-only upload tile: validates type and size, shows a local preview while uploading, and keeps errors next to the tile. */
export function PhotoUploadTile({ id, value, onChange, onBusyChange, invalid }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPG, PNG or WebP).");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`This image is larger than ${MAX_MB} MB. Choose a smaller one.`);
      return;
    }
    setError(null);
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const { url } = await cloudApi.uploadToFolder("achievements", file);
      onChange(url);
    } catch (err) {
      setError(`Upload failed. ${friendlyErrorText(err)}`);
    } finally {
      setBusy(false);
      setPreview(null);
    }
  };

  const shown = preview ?? (value || null);

  return (
    <div className="space-y-2">
      <input ref={inputRef} id={id} type="file" accept="image/*" className="sr-only" onChange={onPick} aria-invalid={invalid || !!error} />
      {shown ? (
        <div className="relative overflow-hidden rounded-xl border border-input bg-muted">
          <img src={shown} alt="Selected photo preview" className={cn("aspect-[4/3] w-full object-cover transition-opacity", busy && "opacity-50")} />
          {busy && (
            <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/40">
              <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
              <span className="rounded-full bg-background/90 px-3 py-1 text-sm font-medium">Uploading photo</span>
            </div>
          )}
          {!busy && (
            <div className="absolute right-2 top-2 flex gap-2">
              <button
                type="button"
                aria-label="Replace photo"
                onClick={() => inputRef.current?.click()}
                className="press flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <RefreshCw className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => { onChange(""); setError(null); }}
                className="press flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <label
          htmlFor={id}
          className={cn(
            "press flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-card px-4 text-center focus-within:ring-2 focus-within:ring-ring",
            invalid || error ? "border-destructive" : "border-input",
          )}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ImagePlus className="h-6 w-6" aria-hidden />
          </span>
          <span className="text-sm font-semibold text-primary">Add a photo</span>
          <span className="text-xs text-muted-foreground">JPG, PNG or WebP, up to {MAX_MB} MB</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
