import { cn } from "@/lib/utils";
import { dateParts } from "./eventUtils";

interface DateTileProps {
  date: string;
  size?: "sm" | "lg";
  tone?: "soft" | "solid" | "onDark";
  className?: string;
}

/** Day + month tile. Renders nothing when the date cannot be parsed. */
export function DateTile({ date, size = "sm", tone = "soft", className }: DateTileProps) {
  const parts = dateParts(date);
  if (!parts) return null;
  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 flex-col items-center justify-center rounded-2xl",
        size === "lg" ? "h-20 w-20" : "h-14 w-14",
        tone === "soft" && "bg-primary/10 text-primary",
        tone === "solid" && "bg-primary text-primary-foreground",
        tone === "onDark" && "bg-white/95 text-primary shadow-lg",
        className
      )}
    >
      <span className={cn("font-semibold uppercase tracking-wide", size === "lg" ? "text-xs" : "text-[11px]")}>{parts.month}</span>
      <span className={cn("font-bold leading-none", size === "lg" ? "text-3xl" : "text-xl")}>{parts.day}</span>
    </div>
  );
}
