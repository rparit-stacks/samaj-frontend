import { AlertCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface FlowFormAlertProps {
  message?: string | null;
  tone?: "error" | "info";
  className?: string;
}

/** Message region shown above the primary button. Renders nothing when empty. */
export function FlowFormAlert({ message, tone = "error", className }: FlowFormAlertProps) {
  if (!message) return null;
  const Icon = tone === "error" ? AlertCircle : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border p-3 text-sm leading-snug rise-in",
        tone === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-primary/20 bg-primary/5 text-foreground",
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{message}</span>
    </div>
  );
}
