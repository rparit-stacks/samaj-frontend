import { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    to: string;
  };
  className?: string;
  children?: ReactNode;
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className,
  children,
}: SectionHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground truncate">{title}</h2>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{subtitle}</p>
        )}
      </div>
      {action && (
        <Link
          to={action.to}
          className="press -mr-2 inline-flex min-h-[44px] shrink-0 items-center gap-0.5 rounded-xl px-3 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {action.label}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
      {children}
    </div>
  );
}
