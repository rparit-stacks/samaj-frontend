import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, User, Phone, Building2, Users, Briefcase, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthField } from "@/components/auth/AuthField";
import { StepProgress } from "@/components/auth/StepProgress";
import { FlowButton } from "@/components/auth/flow-Button";
import { FlowFormAlert } from "@/components/auth/flow-FormAlert";
import { FlowPasswordField } from "@/components/auth/flow-PasswordField";
import { FlowPasswordStrength } from "@/components/auth/flow-PasswordStrength";
import { FlowOtpField } from "@/components/auth/flow-OtpField";
import { FlowStickyBar } from "@/components/auth/flow-StickyBar";
import { flowErrorText } from "@/components/auth/flow-errors";

const TOTAL_STEPS = 4; // before OTP; OTP is step 5 visually

const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password is too long"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    memberRole: z.enum(["member", "family", "business"]),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type SignupValues = z.infer<typeof signupSchema>;

type MemberRole = SignupValues["memberRole"];

const ROLE_OPTIONS: {
  value: MemberRole;
  label: string;
  description: string;
  icon: typeof Users;
}[] = [
  { value: "member", label: "Member", description: "Individual community member", icon: Users },
  { value: "family", label: "Family", description: "Representing a family", icon: Building2 },
  { value: "business", label: "Business", description: "Local business listing", icon: Briefcase },
];

const STEP_LABELS = ["About you", "Password", "Profile", "Review"];

const STEP_TITLES = ["Join Samaj", "Secure your account", "A little more about you", "Almost there"];
const STEP_SUBTITLES = [
  "Tell us who you are to get started.",
  "Choose a strong password you'll remember.",
  "Optional details help personalise your experience.",
  "Review your details and create your account.",
];

export default function UserSignup() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading, completeSession } = useAuth();

  useEffect(() => {
    if (!authLoading && isAuthenticated) navigate("/", { replace: true });
  }, [isAuthenticated, authLoading, navigate]);

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [isLoading, setIsLoading] = useState(false);
  const [otpPhase, setOtpPhase] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const busyRef = useRef(false);
  const topRef = useRef<HTMLDivElement | null>(null);

  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: useMemo(
      () => ({
        name: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
        memberRole: "member",
      }),
      []
    ),
    mode: "onTouched",
  });

  const scrollToTop = () => {
    window.requestAnimationFrame(() =>
      topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" })
    );
  };

  const goNext = async () => {
    let fields: (keyof SignupValues)[] = [];
    if (step === 1) fields = ["name", "email"];
    if (step === 2) fields = ["password", "confirmPassword"];
    if (step === 3) fields = ["phone", "memberRole"];

    setFormError(null);
    const ok = await form.trigger(fields, { shouldFocus: true });
    if (!ok) return;

    setDirection("forward");
    setAnimKey((k) => k + 1);
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
    scrollToTop();
  };

  const goBack = () => {
    setFormError(null);
    if (otpPhase) {
      setOtpPhase(false);
      setOtp("");
      setDirection("back");
      setAnimKey((k) => k + 1);
      return;
    }
    if (step <= 1) {
      navigate("/login");
      return;
    }
    setDirection("back");
    setAnimKey((k) => k + 1);
    setStep((s) => s - 1);
    scrollToTop();
  };

  const registerAccount = async () => {
    if (busyRef.current) return;
    if (!agreed) {
      setConsentError(true);
      setFormError("Please agree to the Terms and Privacy Policy to create your account.");
      return;
    }
    const values = form.getValues();
    busyRef.current = true;
    setIsLoading(true);
    setFormError(null);
    try {
      await authApi.register({
        email: values.email.trim(),
        phone: values.phone?.trim() || undefined,
        password: values.password,
      });
      toast.success("Verification code sent. Check your email.");
      setDirection("forward");
      setAnimKey((k) => k + 1);
      setOtpPhase(true);
      scrollToTop();
    } catch (err) {
      setFormError(
        flowErrorText(err, "Registration failed. Please try again.")
      );
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  };

  const verifyAndFinish = async () => {
    if (busyRef.current) return;
    const values = form.getValues();
    const code = otp.trim().replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) {
      setFormError("Enter the 6-digit verification code.");
      return;
    }
    const email = values.email.trim().toLowerCase();
    busyRef.current = true;
    setOtpLoading(true);
    setFormError(null);
    try {
      const auth = await authApi.verifyOtp({
        identifier: email,
        code,
        purpose: "REGISTRATION",
      });
      completeSession(auth);

      try {
        await authApi.updateProfile({
          name: values.name.trim() || undefined,
          phone: values.phone?.trim() || undefined,
          metadata: {
            memberRole: values.memberRole,
          },
        });
      } catch {
        // Account already exists; the profile can be completed later from Settings.
        toast.message("Account created. Add your name and phone from your profile.");
      }

      toast.success("Account created. Welcome!");
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(flowErrorText(err, "That code did not work. Check it or request a new one."));
    } finally {
      busyRef.current = false;
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async (): Promise<boolean> => {
    const email = form.getValues("email").trim();
    if (!email) {
      setFormError("Email is required.");
      return false;
    }
    setResending(true);
    setFormError(null);
    try {
      await authApi.sendOtp({
        identifier: email,
        type: "EMAIL",
        purpose: "REGISTRATION",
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

  if (authLoading) {
    return (
      <AuthShell footer={null} title="Join Samaj" subtitle="Getting things ready…">
        <div className="space-y-4 pt-2" role="status" aria-label="Loading">
          <div className="skeleton-shimmer h-3 w-full rounded-full" />
          <div className="skeleton-shimmer h-12 w-full rounded-xl" />
          <div className="skeleton-shimmer h-12 w-full rounded-xl" />
        </div>
      </AuthShell>
    );
  }

  const busy = isLoading || otpLoading;
  const values = form.watch();
  const progressCurrent = otpPhase ? TOTAL_STEPS : step;
  const title = otpPhase ? "Verify your email" : STEP_TITLES[step - 1];
  const subtitle = otpPhase
    ? `Enter the code we sent to ${values.email}`
    : STEP_SUBTITLES[step - 1];

  return (
    <AuthShell title={title} subtitle={subtitle} onBack={goBack} backLabel={step <= 1 && !otpPhase ? "Back to sign in" : "Go back"}>
      <div ref={topRef} className="scroll-mt-4" />
      <StepProgress
        steps={TOTAL_STEPS}
        current={progressCurrent}
        labels={otpPhase ? ["", "", "", "Verify email"] : STEP_LABELS}
        className="mb-6"
      />

      <Form {...form}>
        <form
          className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (otpPhase) {
              void verifyAndFinish();
              return;
            }
            if (step < TOTAL_STEPS) {
              void goNext();
              return;
            }
            void registerAccount();
          }}
          noValidate
        >
          <div
            key={animKey}
            className={cn(
              "space-y-5",
              direction === "forward" ? "auth-slide-forward" : "auth-slide-back"
            )}
          >
            {/* Step 1: Name + Email */}
            {!otpPhase && step === 1 && (
              <>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="space-y-0">
                      <FormControl>
                        <AuthField
                          {...field}
                          label="Full name"
                          autoComplete="name"
                          autoCapitalize="words"
                          enterKeyHint="next"
                          placeholder="e.g. Rahul Suryavanshi"
                          leadingIcon={<User />}
                          error={form.formState.errors.name?.message}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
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
                          autoComplete="email"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          enterKeyHint="next"
                          placeholder="e.g. name@example.com"
                          helper="We will send a verification code to this email."
                          leadingIcon={<Mail />}
                          error={form.formState.errors.email?.message}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </>
            )}

            {/* Step 2: Password */}
            {!otpPhase && step === 2 && (
              <>
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormControl>
                        <FlowPasswordField
                          {...field}
                          label="Password"
                          autoComplete="new-password"
                          enterKeyHint="next"
                          placeholder="At least 8 characters"
                          helper="Use 8 to 72 characters."
                          error={form.formState.errors.password?.message}
                        />
                      </FormControl>
                      <FlowPasswordStrength password={values.password} />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem className="space-y-0">
                      <FormControl>
                        <FlowPasswordField
                          {...field}
                          label="Confirm password"
                          autoComplete="new-password"
                          enterKeyHint="next"
                          placeholder="Type the password again"
                          capsHint={false}
                          error={form.formState.errors.confirmPassword?.message}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </>
            )}

            {/* Step 3: Phone + role */}
            {!otpPhase && step === 3 && (
              <>
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem className="space-y-0">
                      <FormControl>
                        <AuthField
                          {...field}
                          label="Phone"
                          optional
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          enterKeyHint="done"
                          placeholder="e.g. +91 98765 43210"
                          leadingIcon={<Phone />}
                          error={form.formState.errors.phone?.message}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold text-foreground">I am joining as</legend>
                  <div role="radiogroup" aria-label="I am joining as" className="grid gap-3 pt-1">
                    {ROLE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = values.memberRole === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() =>
                            form.setValue("memberRole", opt.value, { shouldValidate: true })
                          }
                          className={cn(
                            "press-sm flex min-h-[64px] items-center gap-3 rounded-2xl border-[1.5px] bg-card px-4 py-3 text-left transition-colors",
                            "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25",
                            selected ? "border-primary bg-primary/5" : "border-input"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "bg-primary/10 text-primary"
                            )}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-foreground">
                              {opt.label}
                            </span>
                            <span className="block text-sm text-muted-foreground">
                              {opt.description}
                            </span>
                          </span>
                          {selected ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </>
            )}

            {/* Step 4: Review + consent */}
            {!otpPhase && step === 4 && (
              <>
                <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <ReviewRow label="Name" value={values.name} />
                  <ReviewRow label="Email" value={values.email} />
                  <ReviewRow
                    label="Phone"
                    value={values.phone?.trim() ? values.phone : "Not provided"}
                  />
                  <ReviewRow
                    label="Joining as"
                    value={
                      ROLE_OPTIONS.find((r) => r.value === values.memberRole)?.label ?? "Member"
                    }
                  />
                </div>

                <div
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border-[1.5px] bg-card p-4",
                    consentError && !agreed ? "border-destructive" : "border-input"
                  )}
                >
                  <Checkbox
                    id="signup-consent"
                    checked={agreed}
                    onCheckedChange={(v) => {
                      setAgreed(v === true);
                      if (v === true) {
                        setConsentError(false);
                        setFormError(null);
                      }
                    }}
                    aria-invalid={consentError && !agreed ? true : undefined}
                    className="mt-0.5 h-6 w-6 rounded-md"
                  />
                  <label htmlFor="signup-consent" className="text-sm leading-relaxed text-foreground">
                    I agree to the{" "}
                    <Link to="/terms" className="font-semibold text-primary underline underline-offset-2">
                      Terms
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" className="font-semibold text-primary underline underline-offset-2">
                      Privacy Policy
                    </Link>
                    .
                  </label>
                </div>
              </>
            )}

            {/* Step 5: OTP */}
            {otpPhase && (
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
            )}
          </div>

          <FlowFormAlert message={formError} className="mt-5" />

          <FlowStickyBar>
            <div className="flex gap-3">
              {(step > 1 || otpPhase) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  disabled={busy}
                  className="press h-[52px] flex-1 rounded-xl text-base font-semibold"
                >
                  Back
                </Button>
              )}
              <FlowButton
                type="submit"
                loading={busy}
                loadingLabel={otpPhase ? "Verifying…" : "Creating account…"}
                className="flex-[1.6] w-auto"
              >
                {otpPhase ? "Verify and create account" : step === TOTAL_STEPS ? "Create account" : "Continue"}
              </FlowButton>
            </div>
          </FlowStickyBar>
        </form>
      </Form>

      {!otpPhase && step === 1 && (
        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-muted-foreground">
          Already have an account?
          <Link
            to="/login"
            className="press tap-target inline-flex items-center rounded-lg px-1 font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Sign in
          </Link>
        </p>
      )}
    </AuthShell>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-3 first:pt-0 last:border-0 last:pb-0">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}
