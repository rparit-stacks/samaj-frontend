import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { AuthField, type AuthFieldProps } from "@/components/auth/AuthField";
import { cn } from "@/lib/utils";

type FlowPasswordFieldProps = Omit<AuthFieldProps, "type" | "trailingIcon" | "leadingIcon"> & {
  /** Show a "Caps Lock is on" hint while typing. Default true. */
  capsHint?: boolean;
};

/** Password input with a 44 px show/hide toggle and an optional caps-lock hint. */
export const FlowPasswordField = React.forwardRef<HTMLInputElement, FlowPasswordFieldProps>(
  ({ capsHint = true, helper, onKeyUp, onBlur, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const [caps, setCaps] = React.useState(false);

    return (
      <AuthField
        {...props}
        ref={ref}
        type={visible ? "text" : "password"}
        leadingIcon={<Lock />}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        helper={
          caps && capsHint ? (
            <span className="font-medium text-foreground">Caps Lock is on</span>
          ) : (
            helper
          )
        }
        onKeyUp={(e) => {
          if (capsHint) setCaps(e.getModifierState?.("CapsLock") ?? false);
          onKeyUp?.(e);
        }}
        onBlur={(e) => {
          setCaps(false);
          onBlur?.(e);
        }}
        trailingIcon={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            disabled={props.disabled}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className={cn(
              "press tap-target inline-flex items-center justify-center rounded-lg text-muted-foreground transition-colors",
              "active:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            )}
          >
            {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        }
      />
    );
  }
);
FlowPasswordField.displayName = "FlowPasswordField";
