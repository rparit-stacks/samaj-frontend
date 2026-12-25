import { type ReactNode } from "react";

/** Back/Continue bar that stays above the keyboard and the gesture bar while the form scrolls. */
export function FlowStickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-6 border-t border-border/60 bg-background/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      {children}
    </div>
  );
}
