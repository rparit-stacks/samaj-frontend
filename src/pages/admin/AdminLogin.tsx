import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { adminAuthLogin, fetchSetupStatus, recordAdminSessionExpiry } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [setupError, setSetupError] = useState<unknown>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ email: "", password: "" });

  const checkSetup = useCallback(async (isCancelled: () => boolean) => {
    setCheckingSetup(true);
    setSetupError(null);
    try {
      const { setupRequired } = await fetchSetupStatus();
      if (!isCancelled() && setupRequired) navigate("/install", { replace: true });
    } catch (err) {
      if (!isCancelled()) setSetupError(err);
    } finally {
      if (!isCancelled()) {
        setCheckingSetup(false);
        setTimeout(() => emailRef.current?.focus(), 80);
      }
    }
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;
    void checkSetup(() => cancelled);
    return () => { cancelled = true; };
  }, [checkSetup]);

  const emailError = submitted && !form.email.trim() ? "Enter your email address" : undefined;
  const passwordError = submitted && !form.password ? "Enter your password" : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError(null);
    if (!form.email.trim() || !form.password) return;
    setIsLoading(true);
    try {
      const res = await adminAuthLogin<{
        accessToken: string;
        refreshToken: string;
        expiresIn?: number;
        user: { role: string; id?: string };
      }>({ identifier: form.email.trim(), password: form.password });

      const role = (res.user?.role ?? "").toUpperCase();
      if (role !== "ADMIN" && role !== "MODERATOR") throw new Error("This account does not have admin access.");

      localStorage.setItem("adminAccessToken", res.accessToken);
      localStorage.setItem("adminRefreshToken", res.refreshToken);
      recordAdminSessionExpiry(res.expiresIn);
      if (res.user?.id) localStorage.setItem("samajAdminUserId", res.user.id);

      setRedirecting(true);
      setTimeout(() => navigate("/admin/dashboard", { replace: true }), 60);
    } catch (err) {
      const msg = friendlyErrorText(err);
      setFormError(msg);
      toast.error(msg);
      setIsLoading(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 pb-safe-bottom pt-safe-top">
      <div className="w-full max-w-md py-8">{children}</div>
    </main>
  );

  if (checkingSetup || redirecting) {
    return shell(
      <div role="status" aria-label={redirecting ? "Opening dashboard" : "Checking"} className="rounded-2xl border border-border/70 bg-card p-6 shadow-card">
        <Skeleton className="mx-auto h-16 w-16 rounded-2xl" />
        <Skeleton className="mx-auto mt-5 h-7 w-40" />
        <Skeleton className="mx-auto mt-3 h-4 w-56" />
        <div className="mt-6 space-y-5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">{redirecting ? "Opening dashboard…" : "Checking…"}</p>
      </div>,
    );
  }

  return shell(
    <div className="space-y-4">
      {setupError != null && (
        <div className="rounded-2xl border border-border bg-card">
          <ErrorState
            compact
            error={setupError}
            title="Could not reach the server"
            message="You can still try to sign in, or retry the connection check."
            onRetry={() => { void checkSetup(() => false); }}
          />
        </div>
      )}
      <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:p-6">
        <div className="text-center">
          <BrandLogo className="mx-auto h-16 w-16" rounded="xl" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Admin sign in</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Sign in to open the Samaj control panel</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          {formError && (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {formError}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              ref={emailRef}
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              placeholder="e.g. admin@yourdomain.com"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
            />
            {emailError && <p id="email-error" role="alert" className="text-sm text-destructive">{emailError}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                aria-invalid={!!passwordError}
                aria-describedby={passwordError ? "password-error" : undefined}
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="press absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
              </button>
            </div>
            {passwordError && <p id="password-error" role="alert" className="text-sm text-destructive">{passwordError}</p>}
          </div>

          <Button type="submit" size="lg" className="press h-12 w-full gap-2 text-base" disabled={isLoading}>
            {isLoading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Lock className="h-5 w-5" aria-hidden />}
            {isLoading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="mt-5 space-y-1 border-t border-border pt-4 text-center text-sm text-muted-foreground">
          <p>Authorised personnel only.</p>
          <p>
            First-time setup?{" "}
            <Link to="/install" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-2">
              Open install page
            </Link>
          </p>
          <p>Received an invitation email? Open the link in that email to get started.</p>
        </div>
      </div>
    </div>,
  );
}
