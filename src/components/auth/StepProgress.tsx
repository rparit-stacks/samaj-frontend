import { cn } from "@/lib/utils";

interface StepProgressProps {
  steps: number;
  current: number;
  labels?: string[];
  className?: string;
}

export function StepProgress({ steps, current, labels, className }: StepProgressProps) {
  const label = labels?.[current - 1] ?? `Step ${current}`;
  return (
    <div
      className={cn("w-full", className)}
      role="progressbar"
      aria-valuenow={Math.min(current, steps)}
      aria-valuemin={1}
      aria-valuemax={steps}
      aria-valuetext={`Step ${Math.min(current, steps)} of ${steps}: ${label}`}
    >
      <div className="flex items-center gap-1.5">
        {Array.from({ length: steps }, (_, i) => {
          const step = i + 1;
          const reached = step <= current;
          return (
            <div key={step} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted-foreground/15">
              <div
                className={cn(
                  "h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out",
                  reached ? "scale-x-100" : "scale-x-0"
                )}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          Step {Math.min(current, steps)} of {steps}
        </span>
      </div>
    </div>
  );
}
