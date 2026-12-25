import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { authApi, googleApi } from "@/lib/api";
import { startGoogleSignIn, isNativeAppShell } from "@/lib/googleBridge";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthField } from "@/components/auth/AuthField";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { BrandLogo } from "@/components/BrandLogo";
import { FlowButton } from "@/components/auth/flow-Button";
import { FlowFormAlert } from "@/components/auth/flow-FormAlert";
import { FlowPasswordField } from "@/components/auth/flow-PasswordField";
import { FlowOtpField } from "@/components/auth/flow-OtpField";
import { flowErrorText } from "@/components/auth/flow-errors";

const ONBOARDING_KEY = "samaj_onboarding_done";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function UserLogin() {
  const navigate = useNavigate();
  const { login, loginWithOtp, completeSession, isAuthenticated, isLoading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate("/", { replace: true });
      return;
    }
    if (!authLoading && !isAuthenticated) {
      try {
        if (localStorage.getItem(ONBOARDING_KEY) !== "1") {
          navigate("/onboarding", { replace: true });
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [isAuthenticated, authLoading, navigate]);

  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  /** Google Sign-In only on web — hidden in native Android/iOS app. */
  const showGoogleLogin = useMemo(() => !isNativeAppShell(), []);

  const [otpPhase, setOtpPhase] = useState(false);
  const [otpIdentifier, setOtpIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const passwordRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: useMemo(() => ({ email: "", password: "" }), []),
    mode: "onTouched",
  });

  const triggerShake = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 520);
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        (navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean }).vibrate?.(
          [35, 40, 35]
        );
      }
    } catch {
      // ignore
    }
  };

  const handleLogin = async (values: LoginValues) => {
    if (busyRef.current) return;
    setFormError(null);
    setGoogleNotice(null);
    if (otpPhase) {
      await handleVerifyOtp();
      return;
    }
    busyRef.current = true;
    setIsLoading(true);
    try {
      const result = await login(values.email.trim(), values.password);
      if (result.kind === "challenge") {
        setOtpIdentifier(result.identifier);
        setOtpPhase(true);
        setOtp("");
        toast.success(result.message || "Verification code sent to your email.");
      } else {
        toast.success("Welcome back!");
        navigate("/");
      }
    } catch (err) {
      setFormError(
        flowErrorText(err, "Login failed. Please try again.", {
          unauthorizedText: "Wrong email or password. Check them and try again.",
        })
      );
      triggerShake();
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.trim().replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) {
      setFormError("Enter the 6-digit verification code.");
      return;
    }
    busyRef.current = true;
    setOtpLoading(true);
    try {
      await loginWithOtp(otpIdentifier, code);
      toast.success("Welcome back!");
      navigate("/");
    } catch (err) {
      setFormError(flowErrorText(err, "Invalid or expired code. Check it or request a new one."));
      triggerShake();
    } finally {
      busyRef.current = false;
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async (): Promise<boolean> => {
    if (!otpIdentifier) return false;
    setResending(true);
    setFormError(null);
    try {
      await authApi.sendOtp({
        identifier: otpIdentifier,
        type: "EMAIL",
        purpose: "LOGIN",
      });
      toast.success("Verification code resent");
      return true;
    } catch (err) {
      setFormError(flowErrorText(err, "Could not resend the code. Please try again."));
      return false;
    } finally {
      setResending(false);
    }
  };

  const handleUseDifferentAccount = () => {
    setOtpPhase(false);
    setOtp("");
    setOtpIdentifier("");
    setFormError(null);
  };

  const handleGoogleLogin = () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setFormError(null);
    setGoogleNotice(null);
    const failed = (message: string) => {
      setGoogleLoading(false);
      if (message === "Google Sign-In was cancelled") {
        setGoogleNotice("Google sign-in was cancelled. You can try again or use your email.");
      } else {
        setFormError(message);
      }
    };
    startGoogleSignIn(
      async (idToken) => {
        try {
          const result = await googleApi.verifyIdToken(idToken);
          if (result.kind === "login" && result.accessToken && result.refreshToken && result.user) {
            completeSession({
              accessToken: result.accessToken,
              refreshToken: result.refreshToken,
              expiresIn: result.expiresIn ?? 0,
              user: result.user,
            });
            toast.success("Welcome back!");
            navigate("/", { replace: true });
          } else if (result.kind === "signup") {
            navigate("/google-complete", {
              state: {
                tempToken: result.tempToken,
                email: result.email,
                name: result.name,
                picture: result.picture,
              },
            });
          } else {
            setFormError("Google Sign-In could not be completed. Please try again.");
          }
        } catch (err) {
          setFormError(flowErrorText(err, "Google Sign-In failed. Please try again."));
        } finally {
          setGoogleLoading(false);
        }
      },
      (error) => failed(error)
    ).catch((err: unknown) => failed(flowErrorText(err, "Google Sign-In failed. Please try again.")));
  };

  if (authLoading) {
    return (
      <AuthShell footer={null} title="Samaj" subtitle="Getting things ready…">
        <div className="space-y-4 pt-2" role="status" aria-label="Loading">
          <div className="skeleton-shimmer h-12 w-full rounded-xl" />
          <div className="skeleton-shimmer h-12 w-full rounded-xl" />
          <div className="skeleton-shimmer h-[52px] w-full rounded-xl" />
        </div>
      </AuthShell>
    );
  }

  const submitting = isLoading || otpLoading;

  return (
    <AuthShell
      title={otpPhase ? "Verify it's you" : "Welcome back"}
      subtitle={
        otpPhase
          ? `Enter the 6-digit code we sent to ${otpIdentifier}`
          : "Sign in to your Suryavanshi Samaj account"
      }
      onBack={otpPhase ? handleUseDifferentAccount : undefined}
      backLabel="Use a different account"
      headerVisual={
        <BrandLogo
          className={cn(
            "mx-auto mb-3 h-14 w-14 shadow-[var(--shadow-md)] ring-2 ring-primary-foreground/25 [@media(max-height:620px)]:hidden",
            shake && "animate-vibrate"
          )}
        />
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleLogin)} className="space-y-5" noValidate>
          {!otpPhase ? (
            <div className="space-y-5 rise-in">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-0">
                    <FormControl>
                      <AuthField
                        {...field}
                        label="Email"
                        type="email"
                        inputMode="email"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="e.g. name@example.com"
                        leadingIcon={<Mail />}
                        error={form.formState.errors.email?.message}
                        enterKeyHint="next"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            passwordRef.current?.focus();
                          }
                        }}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="space-y-0">
                    <FormControl>
                      <FlowPasswordField
                        {...field}
                        ref={(el) => {
                          passwordRef.current = el;
                          field.ref(el);
                        }}
                        label="Password"
                        autoComplete="current-password"
                        placeholder="Your password"
                        error={form.formState.errors.password?.message}
                        enterKeyHint="go"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="-mt-3 flex justify-end">
                <Link
                  to="/forgot-password"
                  className="press tap-target inline-flex items-center rounded-lg px-1 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  Forgot password?
                </Link>
              </div>
            </div>
          ) : (
            <div className="rise-in">
              <FlowOtpField
                value={otp}
                onChange={(v) => {
                  setOtp(v);
                  if (formError) setFormError(null);
                }}
                disabled={otpLoading}
                invalid={Boolean(formError)}
                onResend={handleResendOtp}
                resending={resending}
              />
            </div>
          )}

          <FlowFormAlert message={formError} />
          <FlowFormAlert message={googleNotice} tone="info" />

          <FlowButton
            type="submit"
            loading={submitting}
            loadingLabel={otpPhase ? "Verifying…" : "Signing in…"}
          >
            {otpPhase ? "Verify and continue" : "Sign in"}
          </FlowButton>
        </form>
      </Form>

      {!otpPhase && showGoogleLogin && (
        <div className="mt-6 space-y-6">
          <div className="relative" aria-hidden="true">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-sm text-muted-foreground">or</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            disabled={googleLoading || isLoading}
            aria-busy={googleLoading || undefined}
            className="press h-[52px] w-full gap-3 rounded-xl bg-card text-base font-semibold text-foreground"
          >
            {googleLoading ? (
              <Loader2 className="!size-5 animate-spin text-muted-foreground" aria-hidden="true" />
            ) : (
              <GoogleIcon className="h-5 w-5 shrink-0" />
            )}
            {googleLoading ? "Connecting to Google…" : "Continue with Google"}
          </Button>
        </div>
      )}

      {!otpPhase && (
        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-muted-foreground">
          New to Samaj?
          <Link
            to="/signup"
            className="press tap-target inline-flex items-center rounded-lg px-1 font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Create an account
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
