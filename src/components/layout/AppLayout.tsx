import { ReactNode, useEffect, useRef, useState } from "react";
import { MobileHeader } from "./MobileHeader";
import { MobileNav } from "./MobileNav";
import { DesktopSidebar } from "./DesktopSidebar";
import { DesktopHeader } from "./DesktopHeader";
import { PullToRefresh } from "./PullToRefresh";
import { OfflineBanner } from "./OfflineBanner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useNotificationSocket } from "@/hooks/useNotificationSocket";

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
  mobileHeader?: ReactNode;
  /** When set, main area uses pull-to-refresh on mobile (nested scroll container). */
  pullToRefresh?: () => Promise<void>;
  /** Optional extra right-side header buttons (only used by the default mobile header). */
  headerActions?: ReactNode;
  /** Force back arrow on/off in the default mobile header (auto-detected from the path otherwise). */
  showBack?: boolean;
  /** Fallback destination for Back when there is no in-app history. */
  backTo?: string;
}

export function AppLayout({ children, title, mobileHeader, pullToRefresh, headerActions, showBack, backTo }: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { isAuthenticated } = useAuth();
  useNotificationSocket(isAuthenticated);

  // Header gains a soft shadow once content scrolls (sentinel is clipped by the scroll container).
  const [scrolled, setScrolled] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [pullToRefresh]);

  const sentinel = <div ref={sentinelRef} aria-hidden className="pointer-events-none h-px w-full -mb-px" />;

  return (
    <div className="h-dvh flex w-full bg-background app-shell">
      {/* Desktop Sidebar */}
      <DesktopSidebar 
        collapsed={sidebarCollapsed} 
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} 
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Native top inset — covers pages that blank mobileHeader too */}
        <div className="native-status-inset md:hidden" aria-hidden />

        {/* Mobile Header */}
        {mobileHeader ?? (
          <MobileHeader title={title} showBack={showBack} backTo={backTo} actions={headerActions} elevated={scrolled} />
        )}
        
        {/* Desktop Header */}
        <DesktopHeader />

        {/* Connection status (only visible when offline / just restored) */}
        <OfflineBanner />

        {/* Page Content */}
        <main
          className={cn(
            "flex-1 pb-nav-safe md:pb-6 min-h-0",
            "animate-fade-in",
            pullToRefresh ? "flex flex-col overflow-hidden" : "overflow-y-auto"
          )}
        >
          {pullToRefresh ? (
            <PullToRefresh onRefresh={pullToRefresh} className="min-h-0 flex-1">
              {sentinel}
              {children}
            </PullToRefresh>
          ) : (
            <>
              {sentinel}
              {children}
            </>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <MobileNav />
      </div>
    </div>
  );
}
