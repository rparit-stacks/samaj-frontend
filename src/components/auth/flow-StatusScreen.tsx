import { type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

interface FlowStatusScreenProps {
  state: "progress" | "error";
  title: string;
  message?: string;
  actions?: ReactNode;
}

/** Friendly full-screen progress / error state for the sign-in redirect pages. */
export function FlowStatusScreen({ state, title, message, actions }: FlowStatusScreenProps) {
  const isError = state === "error";
  return (
    <AuthShell
      footer={null}
      title={title}
      subtitle={message}
      headerVisual={
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-foreground/15 ring-2 ring-primary-foreground/25">
          {isError ? (
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          )}
        </span>
      }
    >
      <div role={isError ? "alert" : "status"} aria-live="polite" className="flex flex-1 flex-col gap-3 rise-in">
        {isError ? (
          actions
        ) : (
          <div className="space-y-3 pt-2" aria-hidden="true">
            <div className="skeleton-shimmer h-4 w-2/3 rounded-full" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded-full" />
            <span className="sr-only">Please wait</span>
          </div>
        )}
        {!isError && actions}
      </div>
    </AuthShell>
  );
}
