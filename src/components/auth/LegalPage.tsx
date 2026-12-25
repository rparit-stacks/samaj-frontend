import { type ReactNode, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LegalToc, type TocItem } from "@/components/legal/LegalToc";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { cn } from "@/lib/utils";

interface LegalPageProps {
  title: string;
  /** Shown as "Last updated" only when provided. */
  updated?: string;
  children: ReactNode;
  /** Hide the auto-built "On this page" list (short pages). */
  hideToc?: boolean;
  /** Hide the contact block in the footer (pages that already show their own). */
  hideContact?: boolean;
  /** Extra content between the title and the body (search box, summary ...). */
  intro?: ReactNode;
  /** Use the full prose typography (long-form documents). Off for card-based pages. */
  prose?: boolean;
}

const PROSE = cn(
  "text-base leading-[1.7] text-foreground/90",
  "[&_h2]:mt-0 [&_h2]:mb-3 [&_h2]:scroll-mt-20 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-foreground md:[&_h2]:text-2xl",
  "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground",
  "[&_section+section]:mt-10 [&_section+section]:border-t [&_section+section]:border-border/60 [&_section+section]:pt-8",
  "[&_p]:mt-3 [&_p]:text-foreground/85",
  "[&_strong]:font-semibold [&_strong]:text-foreground",
  "[&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2.5 [&_ul]:pl-6 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:space-y-2.5 [&_ol]:pl-6",
  "[&_li]:text-foreground/85 [&_li]:marker:text-primary/60",
  "[&_a]:break-words [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
  "[&_code]:rounded-md [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_code]:break-all",
);

/** Shared chrome for standalone legal / info pages reachable before login. */
export function LegalPage({ title, updated, children, hideToc, hideContact, intro, prose = true }: LegalPageProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [toc, setToc] = useState<TocItem[]>([]);

  // Build "On this page" from the document's own h2 headings (text is never altered).
  useEffect(() => {
    if (hideToc || !bodyRef.current) {
      setToc([]);
      return;
    }
    const items: TocItem[] = [];
    bodyRef.current.querySelectorAll("h2").forEach((h, i) => {
      const id = h.id || `sec-${i + 1}`;
      h.id = id;
      items.push({ id, label: h.textContent?.trim() ?? "" });
    });
    setToc(items);
  }, [children, hideToc]);

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 pt-safe-top backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="native-status-inset md:hidden" aria-hidden />
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-2 sm:px-4">
          <button
            type="button"
            onClick={goBack}
            className="press tap-target inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-primary active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="min-w-0 flex-1 truncate text-base font-semibold">{title}</span>
          <BrandLogo className="h-8 w-8 shrink-0" rounded="xl" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-safe-bottom md:px-6">
        <div className="pb-12 pt-6 md:pt-10">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-4xl">{title}</h1>
          {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated: {updated}</p>}
          {intro}
          {!hideToc && <LegalToc items={toc} />}

          <div ref={bodyRef} className={cn("mt-8 max-w-[68ch]", prose && PROSE)}>
            {children}
          </div>

          <LegalFooter currentPath={pathname} showContact={!hideContact} />
        </div>
      </main>
    </div>
  );
}
