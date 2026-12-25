import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FlowButtonProps extends ButtonProps {
  loading?: boolean;
  loadingLabel?: string;
}

/** Full-width 52 px action button with spinner and busy label. Disabled while loading (no double submit). */
export const FlowButton = React.forwardRef<HTMLButtonElement, FlowButtonProps>(
  ({ loading, loadingLabel, children, className, disabled, ...props }, ref) => (
    <Button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn("press h-[52px] w-full rounded-xl text-base font-semibold", className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="!size-5 animate-spin" aria-hidden="true" />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  )
);
FlowButton.displayName = "FlowButton";
