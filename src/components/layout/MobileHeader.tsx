import { type ReactNode } from "react";
import { ArrowLeft, Bell, Menu, MessageCircle } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { MobileDrawer } from "./MobileDrawer";
import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { notificationApi } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

interface MobileHeaderProps {
  title?: string;
  /** Force the back arrow on/off. Default: shown automatically on sub-pages (paths deeper than one segment). */
  showBack?: boolean;
  /** Where Back goes when there is no in-app history. Default: the parent path, else "/". */
  backTo?: string;
  /** Extra right-side buttons (rendered before chat/notifications). */
  actions?: ReactNode;
  /** Show the soft shadow instead of the hairline (set by AppLayout once content has scrolled). */
  elevated?: boolean;
}

/** Root screens have a single path segment ("/", "/events", "/settings"...); anything deeper is a sub-page. */
function isRootPath(pathname: string): boolean {
  return pathname.split("/").filter(Boolean).length <= 1;
}

function parentPath(pathname: string): string {
  const segs = pathname.split("/").filter(Boolean);
  segs.pop();
  return segs.length ? `/${segs.join("/")}` : "/";
}

const iconBtn =
  "press relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground " +
  "active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function MobileHeader({ title = "Samaj", showBack, backTo, actions, elevated }: MobileHeaderProps) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unreadCount"],
    queryFn: notificationApi.getUnreadCount,
    enabled: isAuthenticated,
  });

  const unread = unreadData?.unread ?? 0;
  const isHome = location.pathname === "/";
  const back = showBack ?? !isRootPath(location.pathname);
  const showBrand = isHome && title === "Samaj";

  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === "number" ? idx > 0 : location.key !== "default") {
      navigate(-1);
    } else {
      navigate(backTo ?? parentPath(location.pathname), { replace: true });
    }
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 md:hidden bg-background/95 backdrop-blur-md border-b transition-shadow duration-200",
        elevated
          ? "border-transparent shadow-[0_6px_16px_-10px_hsl(var(--foreground)/0.35)]"
          : "border-border/70"
      )}
    >
      <div className="flex h-14 items-center gap-1 px-2">
        {back ? (
          <button type="button" onClick={goBack} className={iconBtn} aria-label="Go back">
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
        ) : (
          <Sheet>
            <SheetTrigger asChild>
              <button type="button" className={iconBtn} aria-label="Open menu">
                <Menu className="h-6 w-6" aria-hidden />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-screen max-w-none sm:max-w-md">
              <MobileDrawer />
            </SheetContent>
          </Sheet>
        )}

        {showBrand ? (
          <div className="flex min-w-0 flex-1 items-center gap-2 pl-1">
            <BrandLogo className="h-8 w-8" rounded="xl" />
            <h1 className="truncate text-lg font-bold leading-none text-foreground">Samaj</h1>
          </div>
        ) : (
          <h1 className="min-w-0 flex-1 truncate pl-1 text-lg font-semibold leading-none text-foreground">
            {title}
          </h1>
        )}

        <div className="flex shrink-0 items-center">
          {actions}
          <Link to="/chat" className={iconBtn} aria-label="Chat">
            <MessageCircle className="h-6 w-6" aria-hidden />
          </Link>
          <Link
            to="/notifications"
            className={iconBtn}
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          >
            <Bell className="h-6 w-6" aria-hidden />
            {unread > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-emergency px-1 text-[11px] font-bold leading-none text-emergency-foreground ring-2 ring-background">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
