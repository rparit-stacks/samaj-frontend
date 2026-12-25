import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Eye, EyeOff, Loader2, Shield, Wrench } from "lucide-react";
import { toast } from "sonner";
import { fetchSetupStatus, postParentAdminSetup } from "@/lib/api";
import { cn } from "@/lib/utils";
import { friendlyErrorText } from "@/lib/errors";
import { ErrorState } from "@/components/ui/error-state";

const MIN_LEN = 8;

function strengthOf(pw: string): { score: number; label: string } {
  if (!pw) return { score: 0, label: "" };
  let score = 0;
  if (pw.length >= MIN_LEN) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const label = pw.length < MIN_LEN ? "Too short" : ["Weak", "Fair", "Good", "Strong", "Strong"][Math.min(score, 4)];
  return { score: pw.length < MIN_LEN ? 0 : Math.max(1, score), label };
}

function PasswordInput({
  id, label, value, onChange, show, onToggle, error, helper, describedBy,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void;
  error?: string; helper?: React.ReactNode; describedBy?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={MIN_LEN}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className="pr-12"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="press tap-target absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
      {helper}
      {error && <p id={describedBy} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/**
 * One-time parent admin creation. Shown when the backend reports `setupRequired`.
 * If a parent admin already exists, user is redirected to `/admin/login`.
 */
export default function AdminInstall() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [checkTick, setCheckTick] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ email: "", password: "", confirm: "" });

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    setCheckError(null);
    (async () => {
      try {
        const { setupRequired } = await fetchSetupStatus();
        if (!cancelled && !setupRequired) {
          navigate("/admin/login", { replace: true });
        }
      } catch (err) {
        if (!cancelled) setCheckError(err);
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate, checkTick]);

  const strength = useMemo(() => strengthOf(form.password), [form.password]);
  const mismatch = form.confirm.length > 0 && form.password !== form.confirm;
  const confirmError = mismatch ? "Passwords do not match" : undefined;
  const passwordError = submitted && form.password.length < MIN_LEN ? `Use at least ${MIN_LEN} characters` : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError(null);
    if (form.password.length < MIN_LEN) return;
    if (form.password !== form.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setIsLoading(true);
    try {
      await postParentAdminSetup({ email: form.email.trim(), password: form.password });
      toast.success("Parent admin created. Sign in with your email and password.");
      setDone(true);
    } catch (err) {
      const msg = friendlyErrorText(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 pb-safe-bottom pt-safe-top">
      <div className="w-full max-w-md py-8">{children}</div>
    </main>
  );

  if (checking) {
    return shell(
      <div role="status" aria-label="Checking setup status" className="rounded-2xl border border-border/70 bg-card p-6 shadow-card">
        <Skeleton className="mx-auto h-16 w-16 rounded-2xl" />
        <Skeleton className="mx-auto mt-5 h-7 w-48" />
        <Skeleton className="mx-auto mt-3 h-4 w-64" />
        <div className="mt-6 space-y-5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>,
    );
  }

  if (checkError != null) {
    return shell(
      <div className="rounded-2xl border border-border/70 bg-card">
        <ErrorState
          error={checkError}
          title="Could not reach the server"
          message="We could not check whether setup is needed. Check your connection and try again."
          onRetry={() => setCheckTick((t) => t + 1)}
        />
      </div>,
    );
  }

  if (done) {
    return shell(
      <div role="status" className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-card">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success/15 text-success">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-semibold">Parent admin created</h1>
        <p className="mt-2 text-base text-muted-foreground">Sign in with your email and password to continue.</p>
        <Button asChild size="lg" className="press mt-6 h-12 w-full text-base">
          <Link to="/admin/login">Go to admin sign in</Link>
        </Button>
      </div>,
    );
  }

  return shell(
    <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:p-6">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary/20 text-secondary-foreground">
          <Wrench className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold">First-time setup</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Create the parent admin account. This page appears only when no parent admin exists.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        {formError && (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {formError}
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">Admin email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="e.g. admin@yourdomain.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </div>

        <PasswordInput
          id="password"
          label="Password"
          value={form.password}
          onChange={(v) => setForm((f) => ({ ...f, password: v }))}
          show={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          error={passwordError}
          describedBy="password-hint"
          helper={
            <div id="password-hint" aria-live="polite">
              <div className="flex gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className={cn(
                      "h-1.5 flex-1 rounded-full bg-muted transition-colors",
                      strength.score >= n && (strength.score <= 1 ? "bg-destructive" : strength.score === 2 ? "bg-warning" : "bg-success"),
                    )}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {strength.label ? `Strength: ${strength.label}. ` : ""}Use at least {MIN_LEN} characters.
              </p>
            </div>
          }
        />

        <PasswordInput
          id="confirm"
          label="Confirm password"
          value={form.confirm}
          onChange={(v) => setForm((f) => ({ ...f, confirm: v }))}
          show={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          error={confirmError}
          describedBy="confirm-error"
        />

        <Button type="submit" size="lg" className="press h-12 w-full gap-2 text-base" disabled={isLoading}>
          {isLoading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Shield className="h-5 w-5" aria-hidden="true" />}
          {isLoading ? "Creating…" : "Create parent admin"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already configured?{" "}
        <Link to="/admin/login" className="inline-flex min-h-[44px] items-center font-medium text-primary underline underline-offset-2">
          Admin sign in
        </Link>
      </p>
    </div>,
  );
}
