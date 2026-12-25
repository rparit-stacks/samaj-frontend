import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Search, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { SERVICE_CATEGORIES, SERVICE_GRID_ITEMS } from "@/lib/serviceGridItems";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export default function Services() {
  const [q, setQ] = useState("");
  const sections = useMemo(() => {
    const t = q.trim().toLowerCase();
    return SERVICE_CATEGORIES.map((c) => ({
      ...c,
      items: SERVICE_GRID_ITEMS.filter(
        (s) => s.category === c.id && (!t || s.label.toLowerCase().includes(t) || s.hint.toLowerCase().includes(t))
      ),
    })).filter((c) => c.items.length > 0);
  }, [q]);

  let idx = 0;
  return (
    <AppLayout title="Services">
      <div className="px-4 pt-4 pb-6 md:p-6 max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold">Services</h1>
          <p className="text-sm text-muted-foreground">Everything your Samaj offers, in one place.</p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search services"
            className="pl-11 pr-11"
            aria-label="Search services"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="press absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 inline-flex items-center justify-center rounded-xl text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`svc-${section.id}`} className="space-y-3">
            <h2 id={`svc-${section.id}`} className="text-base font-semibold px-1">
              {section.title}
            </h2>
            <div className="grid grid-cols-2 min-[400px]:grid-cols-3 md:grid-cols-4 gap-3">
              {section.items.map((s) => (
                <Link
                  key={s.to}
                  to={s.to}
                  style={{ "--i": Math.min(idx++, 8) } as CSSProperties}
                  className={cn(
                    "rise-in press-sm select-none tap-target flex flex-col items-center text-center gap-2 p-3 min-h-[116px]",
                    "rounded-2xl border border-border/70 bg-card shadow-card active:bg-muted/60",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  )}
                >
                  <span className={cn("h-12 w-12 rounded-2xl flex items-center justify-center", section.color)}>
                    <s.icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold leading-tight line-clamp-2">{s.label}</span>
                  <span className="text-xs text-muted-foreground leading-tight line-clamp-1">{s.hint}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        {sections.length === 0 && (
          <EmptyState
            icon={<Search className="h-12 w-12 text-muted-foreground" />}
            title="No services found"
            description={`Nothing matches "${q.trim()}". Try a different word.`}
            action={{ label: "Clear search", onClick: () => setQ("") }}
          />
        )}
      </div>
    </AppLayout>
  );
}
