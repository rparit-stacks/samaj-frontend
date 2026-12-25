import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { User, Phone } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { googleApi } from "@/lib/api";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthField } from "@/components/auth/AuthField";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { FlowButton } from "@/components/auth/flow-Button";
import { FlowFormAlert } from "@/components/auth/flow-FormAlert";
import { FlowStatusScreen } from "@/components/auth/flow-StatusScreen";
import { flowErrorText } from "@/components/auth/flow-errors";

interface LocationState {
  tempToken?: string;
  email?: string;
  name?: string;
  picture?: string;
}

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number"),
});

type FormValues = z.infer<typeof schema>;

export default function GoogleCompleteProfile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { completeSession, isAuthenticated, isLoading: authLoading } = useAuth();
  const state = location.state as LocationState | null;
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const phoneRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) navigate("/", { replace: true });
  }, [isAuthenticated, authLoading, navigate]);

  useEffect(() => {
    if (!authLoading && !state?.tempToken) {
      navigate("/login", { replace: true });
    }
  }, [state, authLoading, navigate]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: useMemo(() => ({ name: state?.name ?? "", phone: "" }), [state?.name]),
    mode: "onTouched",
  });

  const handleSubmit = async (values: FormValues) => {
    if (!state?.tempToken || busyRef.current) return;
    busyRef.current = true;
    setFormError(null);
    setIsLoading(true);
    try {
      const auth = await googleApi.completeSignup({
        tempToken: state.tempToken,
        name: values.name.trim(),
        phone: values.phone?.trim() || undefined,
      });
      completeSession(auth);
      toast.success("Welcome to Samaj!");
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(flowErrorText(err, "Could not create your account. Please try again."));
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <FlowStatusScreen
        state="progress"
        title="Checking your session"
        message="One moment please."
      />
    );
  }

  if (!state?.tempToken) {
    // The effect above sends the user back to sign in; show why while it happens.
    return (
      <FlowStatusScreen
        state="error"
        title="Google sign-in expired"
        message="Start again from the sign-in screen to continue with Google."
        actions={
          <FlowButton type="button" onClick={() => navigate("/login", { replace: true })}>
            Back to sign in
          </FlowButton>
        }
      />
    );
  }

  const displayName = state.name || "Google user";

  return (
    <AuthShell
      title="Complete your profile"
      subtitle="Just a few more details to set up your Samaj account."
      onBack={() => navigate("/login", { replace: true })}
      backLabel="Back to sign in"
    >
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        {state.picture ? (
          <img
            src={state.picture}
            alt={`${displayName} profile photo`}
            className="h-14 w-14 shrink-0 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary"
            aria-hidden="true"
          >
            {(state.name || state.email || "G").charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{displayName}</p>
          {state.email ? <p className="truncate text-sm text-muted-foreground">{state.email}</p> : null}
          <div className="mt-1 inline-flex items-center gap-1.5">
            <GoogleIcon className="h-4 w-4 shrink-0" />
            <span className="text-sm text-muted-foreground">Signed in with Google</span>
          </div>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="mt-6 space-y-5" noValidate>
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
                    placeholder="e.g. Rahul Suryavanshi"
                    leadingIcon={<User />}
                    error={form.formState.errors.name?.message}
                    enterKeyHint="next"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        phoneRef.current?.focus();
                      }
                    }}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem className="space-y-0">
                <FormControl>
                  <AuthField
                    {...field}
                    ref={(el) => {
                      phoneRef.current = el;
                      field.ref(el);
                    }}
                    label="Phone"
                    optional
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="e.g. +91 98765 43210"
                    leadingIcon={<Phone />}
                    error={form.formState.errors.phone?.message}
                    enterKeyHint="done"
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FlowFormAlert message={formError} />

          <FlowButton type="submit" loading={isLoading} loadingLabel="Creating account…">
            Join Samaj
          </FlowButton>
        </form>
      </Form>
    </AuthShell>
  );
}
