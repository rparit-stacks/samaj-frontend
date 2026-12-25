import { useEffect, useReducer } from "react";
import { AlertCircle, Check, RotateCw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UploadTask } from "@/lib/uploadQueue";

/** Re-render when the task changes (the queue lives outside React). */
export function useTaskTick(task: UploadTask) {
  const [, force] = useReducer((n: number) => n + 1, 0);
  useEffect(() => task.subscribe(force), [task]);
}

function Ring({ value }: { value: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0.04, Math.min(1, value)))}
        className="transition-[stroke-dashoffset] duration-200"
      />
    </svg>
  );
}

interface UploadThumbProps {
  task: UploadTask;
  index: number;
  className?: string;
  /** Composer mode: shows remove (and retry on failure). Omit for read-only pending cards. */
  onRemove?: () => void;
}

export function UploadThumb({ task, index, className, onRemove }: UploadThumbProps) {
  useTaskTick(task);
  const busy = task.status === "queued" || task.status === "compressing" || task.status === "uploading";
  const pct = Math.round(task.progress * 100);
  const label =
    task.status === "compressing"
      ? "Preparing"
      : task.status === "queued"
        ? "Waiting"
        : task.status === "uploading"
          ? `${pct}%`
          : task.status === "done"
            ? "Uploaded"
            : task.status === "error"
              ? "Failed"
              : "Cancelled";

  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-muted", className)} role="group" aria-label={`Photo ${index + 1}: ${label}`}>
      {task.isVideo ? (
        <video className="h-full w-full object-cover" src={task.previewUrl} muted playsInline />
      ) : (
        <img className="h-full w-full object-cover" src={task.previewUrl} alt="" />
      )}
      {busy && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-white" role="status">
          <Ring value={task.status === "uploading" ? task.progress : 0.05} />
          <span className="text-[11px] font-semibold tabular-nums">{label}</span>
        </div>
      )}
      {task.status === "done" && (
        <span className="absolute bottom-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-success text-success-foreground" aria-hidden>
          <Check className="h-3 w-3" />
        </span>
      )}
      {(task.status === "error" || task.status === "cancelled") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 px-1 text-center text-white">
          <AlertCircle className="h-5 w-5" aria-hidden />
          <span className="text-[11px] font-semibold">{label}</span>
          {onRemove && (
            <button
              type="button"
              onClick={() => task.retry()}
              className="press relative mt-0.5 inline-flex h-7 items-center gap-1 rounded-full bg-white/90 px-2.5 text-[11px] font-semibold text-foreground after:absolute after:-inset-2 after:content-['']"
            >
              <RotateCw className="h-3 w-3" aria-hidden /> Retry
            </button>
          )}
        </div>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={busy ? `Cancel upload of photo ${index + 1}` : `Remove photo ${index + 1}`}
          className="press absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white after:absolute after:-inset-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}
