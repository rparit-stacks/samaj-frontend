import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { adminInvitationApi, recordAdminSessionExpiry } from "@/lib/api";
import { friendlyError, friendlyErrorText } from "@/lib/errors";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/admin/kit";
import { cn } from "@/lib/utils";

type Step = "loading" | "set-password" | "verify-otp" | "success" | "error";

const SERVICE_LABELS: Record<string, string> = {
  COMMUNITY: "Community",
  DIRECTORY: "Directory",
  EMERGENCY: "Emergency",
  DOCUMENTS: "Documents",
  CHAT: "Chat",
  NEWS: "News & Content",
  EVENTS: "Events",
  KYC: "KYC Verification",
  NOTIFICATIONS: "Notifications",
  HISTORY: "Samaj History",
  APP_CONFIG: "App Config",
  EXAM: "Exams",
  MATRIMONY: "Matrimony",
  GALLERY: "Gallery",
  SUGGESTION: "Suggestions",
  ACHIEVER: "Achievers",
  BUSINESS: "Business",
  DONATION: "Donations",
  JOBS: "Job Listings",
};

export default function AdminInviteAccept() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [serviceKeys, setServiceKeys] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [settingPassword, setSettingPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const loadInvite = useCallback(() => {
    if (!token) {
      setErrorMsg("This invitation link is incomplete.");
      setCanRetry(false);
      setStep("error");
      return;
    }
    setStep("loading");
    adminInvitationApi.getDetails(token)
      .then((data) => {
        setInviteEmail(data.email);
        setServiceKeys(data.serviceKeys);
        setExpiresAt(data.expiresAt);
        setStep("set-password");
      })
      .catch((err: unknown) => {
        const kind = friendlyError(err).kind;
        const transient = kind === "offline" || kind === "timeout" || kind === "server";
        setCanRetry(transient);
        setErrorMsg(
          transient ? friendlyErrorText(err) : (err instanceof Error && err.message) || "This invitation is invalid or has expired.",
        );
        setStep("error");
      });
  }, [token]);

  useEffect(() => { loadInvite(); }, [loadInvite]);

  // Resend OTP countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((c) => {
        if (c <= 1) { clearInterval(id); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  const passwordError = submitted && password.length < 8 ? "Use at least 8 characters" : undefined;
  const mismatch = confirmPassword.length > 0 && confirmPassword !== password;
  const confirmError = mismatch ? "Passwords do not match" : submitted && !confirmPassword ? "Re-enter your password" : undefined;

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (password.length < 8 || password !== confirmPassword || !token) return;

    setSettingPassword(true);
    try {
      await adminInvitationApi.setPassword(token, password);
      setStep("verify-otp");
      setResendCooldown(60);
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err: unknown) {
      toast.error(friendlyErrorText(err));
    } finally {
      setSettingPassword(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    setOtpError(null);
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    const next = [...otp];
    for (let i = 0; i < 6; i++) next[i] = text[i] ?? "";
    setOtp(next);
    otpRefs.current[Math.min(text.length, 5)]?.focus();
  };

  const handleVerifyOtp = async () => {
    const code = otp.join("");
    if (code.length < 6) { setOtpError("Enter all 6 digits"); return; }
    if (!token) return;

    setVerifying(true);
    setOtpError(null);
    try {
      const res = await adminInvitationApi.verify(token, code);
      localStorage.setItem("adminAccessToken", res.accessToken);
      localStorage.setItem("adminRefreshToken", res.refreshToken);
      recordAdminSessionExpiry(res.expiresIn);
      if (res.user?.id) localStorage.setItem("samajAdminUserId", res.user.id);
      setStep("success");
      setTimeout(() => navigate("/admin/dashboard", { replace: true }), 2200);
    } catch (err: unknown) {
      const msg = friendlyErrorText(err);
      setOtpError(msg);
      toast.error(msg);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (!token || resendCooldown > 0 || resending) return;
    setResending(true);
    try {
      await adminInvitationApi.setPassword(token, password);
      setResendCooldown(60);
      toast.success(`A new code was sent to ${inviteEmail}`);
    } catch (err) {
      toast.error(friendlyErrorText(err));
    } finally {
      setResending(false);
    }
  };

  const expiresLabel = expiresAt
    ? new Date(expiresAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

  const card = "rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:p-6";
  const heading = (title: string, sub: React.ReactNode) => (
    <div className="text-center">
      <BrandLogo className="mx-auto h-14 w-14" rounded="xl" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>
    </div>
  );

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 pb-safe-bottom pt-safe-top">
      <div className="w-full max-w-md py-8">
        {step === "loading" && (
          <div role="status" aria-label="Checking invitation" className={card}>
            <Skeleton className="mx-auto h-14 w-14 rounded-2xl" />
            <Skeleton className="mx-auto mt-5 h-7 w-48" />
            <Skeleton className="mx-auto mt-3 h-4 w-64" />
            <Skeleton className="mt-6 h-24 w-full rounded-xl" />
            <Skeleton className="mt-5 h-12 w-full rounded-xl" />
            <Skeleton className="mt-5 h-12 w-full rounded-xl" />
            <p className="mt-4 text-center text-sm text-muted-foreground">Checking invitation…</p>
          </div>
        )}

        {step === "error" && (
          <div role="alert" className={cn(card, "text-center")}>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="h-8 w-8" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-semibold">{canRetry ? "Could not check the invitation" : "Invitation not valid"}</h1>
            <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">{errorMsg}</p>
            {!canRetry && (
              <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
                Ask the parent admin to send you a new invitation.
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3">
              {canRetry && (
                <Button type="button" className="press h-12" onClick={loadInvite}>
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden /> Try again
                </Button>
              )}
              <Button asChild variant="outline" className="press h-12">
                <Link to="/admin/login">Go to admin sign in</Link>
              </Button>
            </div>
          </div>
        )}

        {step === "set-password" && (
          <div className="space-y-4">
            {heading("Accept invitation", <>Set up your admin account for <span className="break-all font-medium text-foreground">{inviteEmail}</span></>)}

            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">Your assigned services</p>
              {serviceKeys.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {serviceKeys.map((k) => (
                    <StatusChip key={k} label={SERVICE_LABELS[k] ?? k} tone="primary" />
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-muted-foreground">No services are assigned to this invitation yet.</p>
              )}
              {expiresLabel && <p className="mt-3 text-sm text-muted-foreground">Invitation expires: {expiresLabel}</p>}
            </div>

            <div className={card}>
              <form onSubmit={handleSetPassword} className="space-y-5" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="invite-password">Create password</Label>
                  <div className="relative">
                    <Input
                      id="invite-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-invalid={!!passwordError}
                      aria-describedby="invite-password-help"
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
                  {passwordError
                    ? <p id="invite-password-help" role="alert" className="text-sm text-destructive">{passwordError}</p>
                    : <p id="invite-password-help" className="text-sm text-muted-foreground">Use at least 8 characters.</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="invite-confirm">Confirm password</Label>
                  <Input
                    id="invite-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={!!confirmError}
                  />
                  {confirmError && <p role="alert" className="text-sm text-destructive">{confirmError}</p>}
                </div>

                <Button type="submit" size="lg" className="press h-12 w-full gap-2 text-base" disabled={settingPassword}>
                  {settingPassword ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Lock className="h-5 w-5" aria-hidden />}
                  {settingPassword ? "Sending code…" : "Continue and send code"}
                </Button>
              </form>
            </div>
          </div>
        )}

        {step === "verify-otp" && (
          <div className="space-y-4">
            {heading("Verify your email", <>A 6-digit code was sent to <span className="break-all font-medium text-foreground">{inviteEmail}</span></>)}
            <div className={cn(card, "space-y-5")}>
              <div>
                <Label id="otp-label" className="mb-2 block text-center">Verification code</Label>
                <div role="group" aria-labelledby="otp-label" className="flex justify-center gap-2" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={i === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={digit}
                      aria-label={`Digit ${i + 1}`}
                      aria-invalid={!!otpError}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className={cn(
                        "h-14 w-11 rounded-xl border-[1.5px] border-input bg-card text-center text-xl font-bold text-foreground outline-none transition-colors sm:w-12",
                        "focus:border-primary focus:ring-2 focus:ring-ring/30",
                        digit && "border-primary/50 bg-primary/5",
                        otpError && "border-destructive",
                      )}
                    />
                  ))}
                </div>
                {otpError && <p role="alert" className="mt-2 text-center text-sm text-destructive">{otpError}</p>}
              </div>

              <Button type="button" size="lg" className="press h-12 w-full gap-2 text-base" onClick={handleVerifyOtp} disabled={verifying || otp.join("").length < 6}>
                {verifying ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ShieldCheck className="h-5 w-5" aria-hidden />}
                {verifying ? "Verifying…" : "Verify and activate account"}
              </Button>

              <div className="text-center">
                <Button type="button" variant="ghost" className="press min-h-11" onClick={handleResendOtp} disabled={resendCooldown > 0 || resending}>
                  <RefreshCw className={cn("mr-2 h-4 w-4", resending && "animate-spin")} aria-hidden />
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === "success" && (
          <div role="status" className={cn(card, "text-center")}>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-8 w-8" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-bold">Account activated</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Opening your admin dashboard…</p>
            {serviceKeys.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {serviceKeys.map((k) => (
                  <StatusChip key={k} label={SERVICE_LABELS[k] ?? k} tone="success" />
                ))}
              </div>
            )}
            <Loader2 className="mx-auto mt-5 h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
            <Button asChild variant="outline" className="press mt-4 h-12 w-full">
              <Link to="/admin/dashboard">Open dashboard now</Link>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
