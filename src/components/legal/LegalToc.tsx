import { useState } from "react";
import { ChevronDown, ListTree } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  label: string;
}

/** "On this page" jump list. Collapsible on phones, always open from md up. */
export function LegalToc({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false);
  if (items.length < 3) return null;

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setOpen(false);
  };

  return (
    <nav aria-label="On this page" className="mt-6 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="legal-toc-list"
        className="press tap-target flex min-h-[52px] w-full select-none items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:pointer-events-none"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ListTree className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="flex-1 text-base font-semibold">On this page</span>
        <ChevronDown
          className={cn("h-5 w-5 text-muted-foreground transition-transform duration-200 md:hidden", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      <ol
        id="legal-toc-list"
        className={cn("divide-y divide-border/60 border-t border-border/60", open ? "block" : "hidden md:block")}
      >
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => jump(item.id)}
              className="press tap-target flex min-h-[44px] w-full select-none items-center px-4 py-2.5 text-left text-sm text-foreground/90 active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {item.label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
