import { useCallback, useEffect, useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Loader2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

interface FlowOtpFieldProps {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  /** Returns true when a new code was sent, which restarts the countdown. */
  onResend: () => Promise<boolean>;
  resending?: boolean;
  cooldownSeconds?: number;
}

/** 6-box code input (single one-time-code field underneath, paste supported) with a resend countdown. */
export function FlowOtpField({
  value,
  onChange,
  disabled,
  invalid,
  onResend,
  resending,
  cooldownSeconds = 30,
}: FlowOtpFieldProps) {
  const [left, setLeft] = useState(cooldownSeconds);

  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);

  const resend = useCallback(async () => {
    const ok = await onResend();
    if (ok) setLeft(cooldownSeconds);
  }, [onResend, cooldownSeconds]);

  return (
    <div className="space-y-3">
      <p id="flow-otp-label" className="text-sm font-semibold text-foreground">
        Verification code
      </p>
      <InputOTP
        maxLength={6}
        value={value}
        onChange={onChange}
        disabled={disabled}
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={REGEXP_ONLY_DIGITS}
        aria-labelledby="flow-otp-label"
        aria-invalid={invalid ? true : undefined}
        containerClassName="gap-0 w-full"
      >
        <InputOTPGroup className="w-full justify-between gap-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <InputOTPSlot
              key={i}
              index={i}
              className={
                "h-14 min-w-0 flex-1 rounded-xl border-[1.5px] bg-card text-xl font-semibold first:rounded-xl first:border-l-[1.5px] last:rounded-xl " +
                (invalid ? "border-destructive" : "border-input")
              }
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {left > 0 ? `You can request a new code in ${left}s` : "Didn't get the code?"}
        </p>
        <button
          type="button"
          onClick={resend}
          disabled={left > 0 || resending || disabled}
          className="press tap-target inline-flex items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary disabled:text-muted-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {resending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Resend code
        </button>
      </div>
    </div>
  );
}
