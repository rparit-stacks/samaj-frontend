import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

interface AuthShellProps {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /**
   * When `title` is given the shell renders the branded layout: maroon gradient header
   * (logo, title, subtitle) with a rounded sheet for the form. Without it the original
   * plain layout is used (legal pages rely on that).
   */
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Shows a 44 px back button in the header. */
  onBack?: () => void;
  backLabel?: string;
  /** Replaces the default logo block in the header (e.g. a status icon). */
  headerVisual?: ReactNode;
}

const FOOTER_LINK =
  "inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-primary active:text-primary focus-visible:outline-none focus-visible:underline";

function DefaultFooter({ branded }: { branded?: boolean }) {
  return (
    <footer className={cn(branded ? "mt-auto pt-6" : "pb-safe-bottom")}>
      <div
        className={cn(
          "mx-auto w-full max-w-md flex flex-col items-center gap-1",
          branded ? "px-0" : "px-6 py-6"
        )}
      >
        <nav
          aria-label="Legal and support"
          className="flex flex-wrap items-center justify-center gap-x-1"
        >
          <Link to="/privacy" className={FOOTER_LINK}>
            Privacy
          </Link>
          <Link to="/terms" className={FOOTER_LINK}>
            Terms
          </Link>
          <Link to="/child-safety" className={FOOTER_LINK}>
            Child safety
          </Link>
          <Link to="/delete-account" className={FOOTER_LINK}>
            Delete account
          </Link>
          <Link to="/help" className={FOOTER_LINK}>
            Help
          </Link>
        </nav>
        <p className="text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} Suryavanshi Samaj
        </p>
      </div>
    </footer>
  );
}

export function AuthShell({
  children,
  footer,
  className,
  title,
  subtitle,
  onBack,
  backLabel = "Go back",
  headerVisual,
}: AuthShellProps) {
  if (title === undefined) {
    return (
      <div
        className={cn(
          "min-h-dvh flex flex-col bg-background relative overflow-hidden",
          className
        )}
      >
        {/* Real OS safe-area only (Capacitor). No fake status bar. */}
        <div className="native-status-inset md:hidden" aria-hidden />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-72 w-[140%] rounded-full bg-primary/[0.05] blur-3xl" />
        </div>

        <div className="relative flex flex-1 flex-col">
          <main className="flex-1 w-full">
            <div className="mx-auto w-full max-w-md px-safe-6 pb-8">{children}</div>
          </main>
          {footer === undefined ? <DefaultFooter /> : footer}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "min-h-dvh flex flex-col bg-gradient-primary overflow-x-clip",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col md:py-8">
        <header className="relative px-safe-5 pt-safe-top text-primary-foreground">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-secondary/15 blur-2xl" aria-hidden="true" />
          <div className="relative flex min-h-[44px] items-center pt-3">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="press tap-target -ml-2 inline-flex items-center justify-center rounded-xl text-primary-foreground transition-colors active:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/70"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="relative pb-9 pt-1 text-center">
            {headerVisual ?? (
              <BrandLogo className="mx-auto mb-3 h-14 w-14 shadow-[var(--shadow-md)] ring-2 ring-primary-foreground/25 [@media(max-height:620px)]:hidden" />
            )}
            <h1 className="font-display text-[1.65rem] font-semibold leading-tight tracking-tight text-balance">
              {title}
            </h1>
            {subtitle ? (
              <p className="mx-auto mt-1.5 max-w-[22rem] text-sm leading-snug text-primary-foreground/85 text-balance [@media(max-height:620px)]:hidden">
                {subtitle}
              </p>
            ) : null}
          </div>
        </header>

        <main className="relative flex flex-1 flex-col rounded-t-[28px] bg-background px-safe-5 pb-8 pt-6 shadow-[0_-10px_30px_-12px_rgb(0_0_0/0.35)] md:flex-none md:rounded-[28px] md:shadow-[var(--shadow-lg)]">
          {children}
          {footer === undefined ? <DefaultFooter branded /> : footer}
        </main>
      </div>
    </div>
  );
}
