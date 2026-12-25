import { useRef, useState, useCallback, useEffect, type ReactNode } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: ReactNode;
  className?: string;
  /** Only enable on narrow screens (mobile) */
  mobileOnly?: boolean;
}

const THRESHOLD = 72; // visual pull distance (px) needed to trigger
const MAX_PULL = 110;
const RESISTANCE = 0.5;
const HOLD = 56; // indicator height while refreshing

/** True when a touch started inside a nested scroller that is not at its top (or scrolls sideways). */
function insideNestedScroller(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== root) {
    const style = window.getComputedStyle(el);
    const oy = style.overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight && el.scrollTop > 0) return true;
    const ox = style.overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Wrap scrollable page content. When scrolled to top, pull down to refresh.
 * A round indicator follows the finger, arms at the threshold, and spins while refreshing.
 */
export function PullToRefresh({
  onRefresh,
  children,
  className,
  mobileOnly = true,
}: PullToRefreshProps) {
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);
  const startX = useRef(0);
  const active = useRef(false);
  const decided = useRef(false);
  const pullAmt = useRef(0);
  const refreshingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const runRefresh = useCallback(async () => {
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      await onRefreshRef.current();
    } catch {
      // Screens surface their own errors via ErrorState/toasts; never leave the spinner stuck.
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onStart = (e: TouchEvent) => {
      active.current = false;
      decided.current = false;
      if (refreshingRef.current) return;
      if (mobileOnly && window.matchMedia("(min-width: 768px)").matches) return;
      if (el.scrollTop > 2) return;
      if (insideNestedScroller(e.target, el)) return;
      active.current = true;
      startY.current = e.touches[0].clientY;
      startX.current = e.touches[0].clientX;
      pullAmt.current = 0;
    };

    const onMove = (e: TouchEvent) => {
      if (!active.current) return;
      if (el.scrollTop > 2) {
        active.current = false;
        pullAmt.current = 0;
        setPull(0);
        setDragging(false);
        return;
      }
      const dy = e.touches[0].clientY - startY.current;
      const dx = e.touches[0].clientX - startX.current;
      if (!decided.current) {
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
        decided.current = true;
        // Horizontal swipe or upward scroll: this gesture is not ours.
        if (Math.abs(dx) > Math.abs(dy) || dy < 0) {
          active.current = false;
          return;
        }
        setDragging(true);
      }
      if (dy > 0) {
        const next = Math.min(dy * RESISTANCE, MAX_PULL);
        pullAmt.current = next;
        setPull(next);
        if (e.cancelable) e.preventDefault();
      }
    };

    const onEnd = () => {
      if (!active.current) return;
      active.current = false;
      const should = pullAmt.current >= THRESHOLD;
      pullAmt.current = 0;
      setDragging(false);
      setPull(0);
      if (should && !refreshingRef.current) void runRefresh();
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [mobileOnly, runRefresh]);

  const offset = refreshing ? HOLD : pull;
  const progress = Math.min(pull / THRESHOLD, 1);
  const armed = pull >= THRESHOLD;

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain", className)}
      style={{ touchAction: "pan-y" }}
    >
      {/* Indicator: sits above the content and is revealed as the content is pushed down */}
      <div
        className="pointer-events-none absolute left-0 right-0 top-0 z-30 flex items-center justify-center"
        style={{
          height: HOLD,
          transform: `translateY(${offset - HOLD}px)`,
          opacity: refreshing ? 1 : progress,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease-out",
        }}
        aria-hidden
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-card shadow-md ring-1 ring-border">
          {refreshing ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : (
            <ArrowDown
              className={cn("h-5 w-5 transition-colors", armed ? "text-primary" : "text-muted-foreground")}
              style={{
                transform: `rotate(${armed ? 180 : progress * 120}deg)`,
                transition: dragging ? "none" : "transform 180ms ease-out",
              }}
            />
          )}
        </div>
      </div>

      <div
        style={{
          transform: offset > 0 ? `translateY(${offset}px)` : undefined,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        {children}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {refreshing ? "Refreshing" : ""}
      </span>
    </div>
  );
}
