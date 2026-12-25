import { cn } from "@/lib/utils";

function score(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

const LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"];
const COLORS = ["bg-muted-foreground/25", "bg-destructive", "bg-warning", "bg-success", "bg-success"];

/** Visual hint only. The real rule (8 to 72 characters) is enforced by the form schema. */
export function FlowPasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const s = password.length < 8 ? 0 : Math.max(score(password), 1);
  return (
    <div role="status" aria-live="polite" className="space-y-1.5">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-200",
              i <= s ? COLORS[s] : "bg-muted-foreground/15"
            )}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Password strength: <span className="font-semibold text-foreground">{LABELS[s]}</span>
        {s < 3 ? " · Mix upper and lower case, numbers and symbols for a stronger password." : ""}
      </p>
    </div>
  );
}
