import { ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, FileText, Calendar, AlertTriangle,
  MessageSquare, Image, Heart, GraduationCap, Settings, Bell,
  LogOut, Menu, ChevronDown, Shield, History, Trophy, BookOpen, HandCoins, Briefcase, ClipboardList, UserCheck,
  PanelLeftClose, PanelLeftOpen, GalleryHorizontal, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isAdminKycEnabled } from "@/lib/featureFlags";
import { adminSystemApi, clearAdminTokensClientSide, startAdminSessionKeepAlive } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { BrandLogo } from "@/components/BrandLogo";

const sidebarItemsAll: Array<{ to: string; icon: typeof LayoutDashboard; label: string }> = [
  { to: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/admin/users", icon: Users, label: "User Management" },
  { to: "/admin/kyc", icon: Shield, label: "KYC Verification" },
  { to: "/admin/content", icon: FileText, label: "News & Content" },
  { to: "/admin/directory", icon: Users, label: "Directory" },
  { to: "/admin/events", icon: Calendar, label: "Events" },
  { to: "/admin/emergency", icon: AlertTriangle, label: "Emergency" },
  { to: "/admin/community", icon: MessageSquare, label: "Community Posts" },
  { to: "/admin/gallery", icon: Image, label: "Gallery" },
  { to: "/admin/documents", icon: FileText, label: "Documents" },
  { to: "/admin/matrimony", icon: Heart, label: "Matrimony" },
  { to: "/admin/exams", icon: GraduationCap, label: "Exams & Scholarships" },
  { to: "/admin/achievements", icon: Trophy, label: "Achievers" },
  { to: "/admin/history", icon: BookOpen, label: "Samaj History" },
  { to: "/admin/donations", icon: HandCoins, label: "Donations" },
  { to: "/admin/business", icon: Briefcase, label: "Business" },
  { to: "/admin/jobs", icon: ClipboardList, label: "Job listings" },
  { to: "/admin/sub-admins", icon: UserCheck, label: "Sub Admins" },
  { to: "/admin/settings#banners", icon: GalleryHorizontal, label: "Homepage banners" },
  { to: "/admin/settings", icon: Settings, label: "Settings" },
  { to: "/admin/audit-logs", icon: History, label: "Audit Logs" },
];

function sidebarItemsForBuild(): typeof sidebarItemsAll {
  if (isAdminKycEnabled()) return sidebarItemsAll;
  return sidebarItemsAll.filter((i) => i.to !== "/admin/kyc");
}

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: me, isPending: meLoading, isError: meError, refetch: refetchMe, isRefetching: meRefetching } = useQuery({
    queryKey: ["admin", "system", "me"],
    queryFn: adminSystemApi.me,
  });

  const { allowedItems, isParentAdmin } = useMemo(() => {
    const sidebarItems = sidebarItemsForBuild();
    if (!me) {
      // Fallback: show minimum until `/admin/system/me` loads.
      const minimal = sidebarItems.filter((i) => i.to === "/admin/dashboard");
      return { allowedItems: minimal, isParentAdmin: false };
    }
    if (me.fullAccess || me.parentAdmin || String(me.role).toUpperCase() === "ADMIN") {
      return { allowedItems: sidebarItems, isParentAdmin: true };
    }
    const keys = new Set((me.assignedServiceKeys ?? []).map((k) => String(k).toUpperCase()));
    const allowed = sidebarItems.filter((i) => {
      // Sub-admins should not see Settings (parent-only).
      if (i.to === "/admin/dashboard") return true;
      if (i.to === "/admin/content") return keys.has("NEWS");
      if (i.to === "/admin/documents") return keys.has("DOCUMENTS");
      if (i.to === "/admin/emergency") return keys.has("EMERGENCY");
      if (i.to === "/admin/events") return keys.has("EVENTS");
      if (i.to === "/admin/kyc") return keys.has("KYC");
      if (i.to === "/admin/community") return keys.has("COMMUNITY");
      if (i.to === "/admin/gallery") return keys.has("GALLERY");
      if (i.to === "/admin/matrimony") return keys.has("MATRIMONY");
      if (i.to === "/admin/exams") return keys.has("EXAM");
      if (i.to === "/admin/achievements") return keys.has("ACHIEVER");
      if (i.to === "/admin/history") return keys.has("HISTORY");
      if (i.to === "/admin/donations") return keys.has("DONATION") || me?.parentAdmin === true;
      if (i.to === "/admin/business") return keys.has("BUSINESS");
      if (i.to === "/admin/jobs") return keys.has("JOBS");
      // User management is parent-only until backend endpoints exist.
      if (i.to === "/admin/users") return false;
      return false;
    });
    return { allowedItems: allowed, isParentAdmin: false };
  }, [me]);

  useEffect(() => {
    const stop = startAdminSessionKeepAlive();
    return stop;
  }, []);

  // Close the phone drawer whenever the route changes.
  useEffect(() => { setDrawerOpen(false); }, [location.pathname, location.hash]);

  const isActive = (to: string) => {
    const [path, hash] = to.split("#");
    if (hash) return location.pathname === path && location.hash === `#${hash}`;
    if (path === "/admin/settings") return location.pathname === path && location.hash !== "#banners";
    if (path === "/admin/matrimony") return location.pathname.startsWith("/admin/matrimony");
    return location.pathname === path || (path !== "/admin/dashboard" && location.pathname.startsWith(`${path}/`));
  };

  const logout = () => {
    clearAdminTokensClientSide();
    navigate("/admin/login");
  };

  const roleLabel = isParentAdmin ? "Parent admin" : "Sub admin";
  const roleInitials = isParentAdmin ? "PA" : "SA";

  const renderNav = (collapsed: boolean) => (
    <nav aria-label="Admin sections" className="space-y-1 p-3">
      {meLoading
        ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)
        : allowedItems.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  collapsed && "justify-center",
                  active ? "bg-primary text-primary-foreground font-semibold shadow-sm" : "text-foreground/80 hover:bg-muted",
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              </Link>
            );
          })}
    </nav>
  );

  const brand = (compact: boolean) => (
    <Link to="/admin/dashboard" className="flex min-w-0 items-center gap-3">
      <BrandLogo className="h-9 w-9" rounded="xl" />
      {!compact && (
        <div className="min-w-0">
          <p className="truncate font-semibold leading-tight text-foreground">Samaj Admin</p>
          <p className="text-xs text-muted-foreground">Control panel</p>
        </div>
      )}
    </Link>
  );

  return (
    <div className="min-h-dvh bg-background [--admin-header-h:calc(3.5rem+env(safe-area-inset-top,0px))]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-card transition-[width] duration-300 lg:flex",
          sidebarOpen ? "w-64" : "w-20",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          {brand(!sidebarOpen)}
          {sidebarOpen && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
              className="press flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
            >
              <PanelLeftClose className="h-5 w-5" />
            </button>
          )}
        </div>
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Expand sidebar"
            className="press mx-auto mt-2 flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <PanelLeftOpen className="h-5 w-5" />
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{renderNav(!sidebarOpen)}</div>
        <div className="shrink-0 border-t border-border p-3">
          <button
            type="button"
            onClick={logout}
            className={cn(
              "press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-destructive hover:bg-destructive/10",
              !sidebarOpen && "justify-center",
            )}
          >
            <LogOut className="h-5 w-5" aria-hidden />
            {sidebarOpen && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Phone / tablet drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="flex w-[85%] max-w-xs flex-col gap-0 p-0 pt-safe-top lg:hidden">
          <SheetHeader className="border-b border-border px-4 py-3 text-left">
            <SheetTitle className="sr-only">Admin menu</SheetTitle>
            <SheetDescription className="sr-only">Navigate between admin sections</SheetDescription>
            {brand(false)}
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">{renderNav(false)}</div>
          <div className="shrink-0 border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={logout}
              className="press flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-5 w-5" aria-hidden /> Log out
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main */}
      <div className={cn("transition-[margin] duration-300", sidebarOpen ? "lg:ml-64" : "lg:ml-20")}>
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 pt-safe-top backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:h-16">
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open admin menu"
                className="press -ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-foreground hover:bg-muted"
              >
                <Menu className="h-6 w-6" />
              </button>
              {brand(false)}
            </div>
            <p className="hidden text-sm text-muted-foreground lg:block">Samaj administration</p>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="press flex min-h-11 items-center gap-2 rounded-xl px-2 hover:bg-muted"
                >
                  {meLoading ? (
                    <Skeleton className="h-9 w-9 rounded-full" />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {roleInitials}
                    </span>
                  )}
                  <span className="hidden text-left sm:block">
                    <span className="block text-sm font-medium leading-tight text-foreground">{meLoading ? "Loading…" : roleLabel}</span>
                    <span className="block text-xs text-muted-foreground">{isParentAdmin ? "Full access" : "Restricted access"}</span>
                  </span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {isParentAdmin && (
                  <>
                    <DropdownMenuItem className="min-h-11" onClick={() => navigate("/admin/audit-logs")}>
                      <History className="mr-2 h-4 w-4" aria-hidden /> Audit logs
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" onClick={logout}>
                  <LogOut className="mr-2 h-4 w-4" aria-hidden /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6">
          {meError && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-3 text-sm">
              <span>We could not load your admin permissions, so only the dashboard is shown.</span>
              <button
                type="button"
                onClick={() => refetchMe()}
                disabled={meRefetching}
                className="press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3 font-medium"
              >
                <RefreshCw className={cn("h-4 w-4", meRefetching && "animate-spin")} aria-hidden /> Retry
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
