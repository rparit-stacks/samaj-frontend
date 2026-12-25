import { CheckCircle2, HelpCircle, Loader2, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type RsvpValue = "going" | "interested" | "not_going";

const OPTIONS: { value: RsvpValue; label: string; icon: LucideIcon; active: string }[] = [
  { value: "going", label: "Going", icon: CheckCircle2, active: "bg-success text-success-foreground border-success" },
  { value: "interested", label: "Maybe", icon: HelpCircle, active: "bg-secondary text-secondary-foreground border-secondary" },
  { value: "not_going", label: "Not going", icon: XCircle, active: "bg-foreground/80 text-background border-foreground/80" },
];

interface RsvpControlProps {
  value: RsvpValue | null;
  pending: RsvpValue | null;
  onSelect: (v: RsvpValue) => void;
}

/** Three-way RSVP selection. `value` is the (optimistic) selection, `pending` the one being saved. */
export function RsvpControl({ value, pending, onSelect }: RsvpControlProps) {
  return (
    <div role="radiogroup" aria-label="Your RSVP" className="grid grid-cols-3 gap-2">
      {OPTIONS.map(({ value: v, label, icon: Icon, active }) => {
        const selected = value === v;
        const busy = pending === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={pending !== null}
            onClick={() => onSelect(v)}
            className={cn(
              "press flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-sm font-semibold select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70",
              selected ? active : "border-input bg-card text-foreground"
            )}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
