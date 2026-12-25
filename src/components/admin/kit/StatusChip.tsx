import { cn } from "@/lib/utils";

export type ChipTone = "success" | "warning" | "danger" | "info" | "neutral" | "primary";

const TONES: Record<ChipTone, { chip: string; dot: string }> = {
  success: { chip: "border-success/30 bg-success/10", dot: "bg-success" },
  warning: { chip: "border-warning/40 bg-warning/15", dot: "bg-warning" },
  danger: { chip: "border-destructive/30 bg-destructive/10", dot: "bg-destructive" },
  info: { chip: "border-accent/30 bg-accent/10", dot: "bg-accent" },
  primary: { chip: "border-primary/25 bg-primary/10", dot: "bg-primary" },
  neutral: { chip: "border-border bg-muted", dot: "bg-muted-foreground" },
};

/** Status pill: colour dot + text so status never relies on colour alone. */
export function StatusChip({ label, tone = "neutral", className }: { label: string; tone?: ChipTone; className?: string }) {
  const t = TONES[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold text-foreground", t.chip, className)}>
      <span className={cn("h-2 w-2 rounded-full", t.dot)} aria-hidden />
      {label}
    </span>
  );
}
