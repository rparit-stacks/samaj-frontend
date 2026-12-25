import { ReactNode, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Heart, LayoutDashboard, MessageCircle, UserCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { matrimonyApi } from "@/lib/api";

interface MatrimonyLayoutProps {
  children: ReactNode;
  title?: string;
  backTo?: string;
  backMode?: "root" | "history";
}

const navItems = [
  { to: "/matrimony/my", label: "My profiles", icon: UserCircle2 },
  { to: "/matrimony/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/matrimony/chats", label: "Chats", icon: MessageCircle },
  { to: "/matrimony", label: "Browse", icon: Heart },
] as const;

/** Cap the badge so it never overflows the tab. */
function badgeText(n: number): string {
  return n > 9 ? "9+" : String(n);
}

export function MatrimonyLayout({
  children,
  title = "Matrimony",
  backTo = "/",
  // For the matrimony module, the back button should exit matrimony
  // (not go back to a previous matrimony screen in the history stack).
  backMode = "root",
}: MatrimonyLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Real data only: interests waiting for my answer. A failed request just hides the badge.
  const { data: received } = useQuery({
    queryKey: ["matrimony-interests", "received-pending"],
    queryFn: () => matrimonyApi.listInterestsReceived({ page: 0, size: 50 }),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const pendingReceived = received?.content.filter((i) => i.status === "PENDING").length ?? 0;
  const badgeFor = (to: string) => (to === "/matrimony/dashboard" ? pendingReceived : 0);

  const activeTo = useMemo(() => {
    const path = location.pathname;
    if (path.startsWith("/matrimony/chats")) return "/matrimony/chats";
    if (path.startsWith("/matrimony/dashboard")) return "/matrimony/dashboard";
    if (path.startsWith("/matrimony/my")) return "/matrimony/my";
    if (path.startsWith("/matrimony/profile/")) return "/matrimony/my";
    if (path.startsWith("/matrimony/profile/new")) return "/matrimony/my";
    return "/matrimony";
  }, [location.pathname]);

  const handleBack = (mode: "root" | "history") => {
    // History is the default UX for the matrimony header.
    // If history is empty (rare), fall back to `backTo`.
    if (mode === "root") {
      navigate(backTo);
      return;
    }
    const historyLen = typeof window !== "undefined" ? window.history.length : 2;
    if (historyLen <= 1) navigate(backTo);
    else navigate(-1);
  };

  return (
    <div className="flex h-dvh w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[260px] border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-full w-full flex-col">
          <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-sidebar-primary">
              <Heart className="h-5 w-5 text-sidebar-primary-foreground" aria-hidden />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-sidebar-foreground">Matrimony</h1>
              <p className="truncate text-xs text-sidebar-foreground/60">Profiles & matching</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Matrimony sections">
            {navItems.map((item) => {
              const isActive = activeTo === item.to;
              const count = badgeFor(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "press flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-md"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  )}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden />
                  <span className="flex-1 font-medium">{item.label}</span>
                  {count > 0 && (
                    <span
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[11px] font-bold text-secondary-foreground"
                      aria-label={`${count} pending ${count === 1 ? "interest" : "interests"}`}
                    >
                      {badgeText(count)}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-sidebar-border px-4 py-3">
            <Button
              variant="outline"
              className="press w-full justify-start gap-2"
              onClick={() => handleBack(backMode)}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Back to Samaj
            </Button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile header + segmented tabs (fixed above the scrolling content) */}
        <header className="z-40 shrink-0 border-b border-border/70 bg-background/95 pt-safe-top backdrop-blur md:hidden">
          <div className="flex h-14 items-center gap-2 px-2">
            <Button
              variant="ghost"
              size="icon"
              className="press tap-target shrink-0 rounded-full"
              onClick={() => handleBack(backMode)}
              aria-label="Back"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Heart className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <h1 className="truncate text-base font-semibold leading-tight">{title}</h1>
            </div>
          </div>

          <nav className="px-3 pb-2.5" aria-label="Matrimony sections">
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-muted p-1">
              {navItems.map((item) => {
                const isActive = activeTo === item.to;
                const Icon = item.icon;
                const count = badgeFor(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "press relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground active:bg-card/60",
                    )}
                  >
                    <span className="relative">
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                      {count > 0 && (
                        <span
                          className="absolute -right-2.5 -top-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold leading-none text-secondary-foreground"
                          aria-label={`${count} pending ${count === 1 ? "interest" : "interests"}`}
                        >
                          {badgeText(count)}
                        </span>
                      )}
                    </span>
                    <span className={cn("w-full truncate text-center text-[11px] leading-none", isActive ? "font-semibold" : "font-medium")}>
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto pb-safe-bottom md:pb-6">{children}</main>
      </div>
    </div>
  );
}
