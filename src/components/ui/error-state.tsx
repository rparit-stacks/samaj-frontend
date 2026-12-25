import { AlertTriangle, LockKeyhole, RefreshCw, SearchX, ServerCrash, WifiOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { friendlyError, type ErrorKind } from "@/lib/errors";

const ICONS: Record<ErrorKind, LucideIcon> = {
  offline: WifiOff,
  timeout: WifiOff,
  auth: LockKeyhole,
  forbidden: LockKeyhole,
  notFound: SearchX,
  server: ServerCrash,
  unknown: AlertTriangle,
};

interface ErrorStateProps {
  /** The thrown error (from react-query `error`, a catch block, ...). Used to pick wording and icon. */
  error?: unknown;
  /** Override the generated title / message. */
  title?: string;
  message?: string;
  /** Shows a Retry button when given. */
  onRetry?: () => void;
  retrying?: boolean;
  /** Smaller inline version for a section inside a screen. */
  compact?: boolean;
  className?: string;
}

/**
 * The one error screen for failed loads. Always tells the user what happened and offers a way forward,
 * so a failed request never ends in a blank page.
 */
export function ErrorState({ error, title, message, onRetry, retrying, compact, className }: ErrorStateProps) {
  const f = friendlyError(error);
  const Icon = ICONS[f.kind];

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center rise-in",
        compact ? "gap-2 rounded-2xl border border-border bg-card px-4 py-6" : "gap-3 px-6 py-14",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center rounded-full bg-destructive/10 text-destructive",
          compact ? "h-11 w-11" : "h-16 w-16",
        )}
      >
        <Icon className={compact ? "h-5 w-5" : "h-7 w-7"} aria-hidden />
      </div>
      <div className="space-y-1">
        <p className={cn("font-semibold text-foreground", compact ? "text-sm" : "text-base")}>{title ?? f.title}</p>
        <p className={cn("text-muted-foreground max-w-xs mx-auto", compact ? "text-xs" : "text-sm")}>
          {message ?? f.message}
        </p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          disabled={retrying}
          className="press mt-1 min-h-11 rounded-xl px-5"
        >
          <RefreshCw className={cn("mr-2 h-4 w-4", retrying && "animate-spin")} aria-hidden />
          {retrying ? "Trying again…" : "Try again"}
        </Button>
      )}
    </div>
  );
}
