import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const ROW =
  "press tap-target flex w-full items-center gap-3 px-4 py-3 min-h-[64px] text-left select-none active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

export function ContactRow({
  icon, tone = "bg-primary/10 text-primary", label, value, href, to, external,
}: {
  icon: LucideIcon; tone?: string; label: string; value: string; href?: string; to?: string; external?: boolean;
}) {
  const inner = (
    <>
      <Tile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{label}</span>
        <span className="block break-words text-base font-medium">{value}</span>
      </span>
      {(href || to) && <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </>
  );
  if (to) return <Link to={to} className={ROW}>{inner}</Link>;
  if (href) {
    return (
      <a href={href} className={ROW} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {inner}
      </a>
    );
  }
  return <div className={cn(ROW, "active:bg-transparent")}>{inner}</div>;
}
