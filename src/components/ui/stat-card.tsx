import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    label: string;
  };
  variant?: "default" | "primary" | "secondary" | "accent";
  className?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = "default",
  className,
}: StatCardProps) {
  const variants = {
    default: "bg-card border border-border/60",
    primary: "bg-gradient-primary text-primary-foreground",
    secondary: "bg-gradient-secondary text-secondary-foreground",
    accent: "bg-accent text-accent-foreground",
  };

  const iconVariants = {
    default: "bg-primary/10 text-primary",
    primary: "bg-primary-foreground/20 text-primary-foreground",
    secondary: "bg-secondary-foreground/15 text-secondary-foreground",
    accent: "bg-accent-foreground/20 text-accent-foreground",
  };

  const quiet = variant === "default" ? "text-muted-foreground" : "opacity-80";

  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl p-4 md:p-5 shadow-card",
        variants[variant],
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className={cn("text-sm font-medium truncate", quiet)}>{title}</p>
          <p className="text-2xl md:text-3xl font-bold leading-tight tabular-nums truncate">{value}</p>
          {subtitle && <p className={cn("text-xs line-clamp-2", quiet)}>{subtitle}</p>}
          {trend && (
            <div className="flex items-center gap-1 pt-0.5">
              <span
                className={cn(
                  "text-xs font-semibold",
                  variant !== "default"
                    ? ""
                    : trend.value >= 0
                      ? "text-success"
                      : "text-destructive"
                )}
              >
                {trend.value >= 0 ? "+" : ""}
                {trend.value}%
              </span>
              <span className={cn("text-xs", quiet)}>{trend.label}</span>
            </div>
          )}
        </div>
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconVariants[variant])}>
          <Icon className="h-5 w-5" aria-hidden />
        </div>
      </div>
    </div>
  );
}
