import { Link, useLocation } from "react-router-dom";
import { BarChart3, FileText, Heart, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/admin/matrimony", label: "Profiles", icon: Heart },
  { to: "/admin/matrimony/safety", label: "Safety", icon: ShieldAlert },
  { to: "/admin/matrimony/content", label: "Content", icon: FileText },
  { to: "/admin/matrimony/analytics", label: "Analytics", icon: BarChart3 },
];

/** Tab strip shared by the four matrimony admin screens; scrolls sideways on phones. */
export function MatrimonyAdminNav() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Matrimony admin sections" className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-2 sm:w-auto">
        {TABS.map((t) => {
          const active = pathname === t.to;
          return (
            <li key={t.to}>
              <Link
                to={t.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground/80",
                )}
              >
                <t.icon className="h-4 w-4" aria-hidden />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface PagerProps {
  page: number;
  totalPages?: number;
  onChange: (p: number) => void;
}

/** Previous / Next pager with 44px buttons. Hidden when there is only one page. */
export function MatrimonyPager({ page, totalPages = 0, onChange }: PagerProps) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Page {page + 1} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" className="press min-h-11" disabled={page === 0} onClick={() => onChange(Math.max(0, page - 1))}>
          Previous
        </Button>
        <Button variant="outline" className="press min-h-11" disabled={page + 1 >= totalPages} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
