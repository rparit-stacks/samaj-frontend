import { Link, useLocation } from "react-router-dom";
import {
  Home,
  LayoutGrid,
  AlertTriangle,
  MessageSquare,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";

interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
  isEmergency?: boolean;
  match: (pathname: string) => boolean;
}

const navItems: NavItem[] = [
  {
    to: "/",
    icon: Home,
    label: "Home",
    match: (p) => p === "/",
  },
  {
    to: "/services",
    icon: LayoutGrid,
    label: "Services",
    match: (p) => p === "/services",
  },
  {
    to: "/emergency",
    icon: AlertTriangle,
    label: "Emergency",
    isEmergency: true,
    match: (p) => p.startsWith("/emergency"),
  },
  {
    to: "/feeds",
    icon: MessageSquare,
    label: "Community",
    match: (p) => p.startsWith("/feeds"),
  },
  {
    to: "/profile",
    icon: User,
    label: "Profile",
    match: (p) => p.startsWith("/profile") || p === "/settings",
  },
];

export function MobileNav() {
  const location = useLocation();
  const keyboardInset = useKeyboardInset();

  // Hide the bar entirely while the keyboard is open — a fixed-position bar
  // combined with a resizing viewport otherwise leaves a stale gap between
  // where the bar renders and where the reserved content padding expects it.
  if (keyboardInset > 0) return null;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden"
      aria-label="Primary"
    >
      <div className="bg-background/95 backdrop-blur-md border-t border-border/70 shadow-[0_-8px_24px_-16px_hsl(var(--foreground)/0.3)]">
        <div className="flex items-stretch justify-between pb-safe-bottom px-1">
          {navItems.map((item) => {
            const isActive = item.match(location.pathname);

            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "press relative flex h-[60px] flex-1 min-w-0 max-w-[20%] flex-col items-center justify-center gap-0.5 rounded-xl select-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  isActive
                    ? item.isEmergency
                      ? "text-emergency"
                      : "text-primary"
                    : item.isEmergency
                      ? "text-emergency/75"
                      : "text-muted-foreground"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {/* Fixed-size icon pill so nothing moves when the active tab changes */}
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200",
                    isActive
                      ? item.isEmergency
                        ? "bg-emergency/15"
                        : "bg-primary/10"
                      : "bg-transparent"
                  )}
                >
                  <item.icon
                    className="h-[22px] w-[22px]"
                    strokeWidth={isActive ? 2.5 : 2}
                    fill={isActive ? "currentColor" : "none"}
                    fillOpacity={isActive ? 0.18 : 0}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "w-full truncate text-center text-[11px] leading-none",
                    isActive ? "font-semibold" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
