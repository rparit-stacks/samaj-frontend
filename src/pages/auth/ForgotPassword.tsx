import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, LifeBuoy, MailCheck, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthField } from "@/components/auth/AuthField";
import { FlowButton } from "@/components/auth/flow-Button";
import { FlowFormAlert } from "@/components/auth/flow-FormAlert";
import { flowErrorText } from "@/components/auth/flow-errors";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
});

type Values = z.infer<typeof schema>;

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate("/login"));

  const onSubmit = async (values: Values) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsLoading(true);
    setFormError(null);
    try {
      // Soft UX: no password-reset API exists. Acknowledge without inventing a broken call.
      await new Promise((r) => window.setTimeout(r, 600));
      setSubmittedEmail(values.email.trim());
      toast.success("Request noted. See the next steps on screen.");
    } catch (err) {
      setFormError(flowErrorText(err, "Could not send the request. Please try again."));
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  };

  const submitted = submittedEmail !== null;

  return (
    <AuthShell
      title={submitted ? "Check your next steps" : "Reset your password"}
      subtitle={
        submitted
          ? undefined
          : "Enter the email linked to your account and we will guide you through the next steps."
      }
      onBack={goBack}
    >
      {!submitted ? (
        <>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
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
                        enterKeyHint="send"
                        placeholder="e.g. name@example.com"
                        leadingIcon={<Mail />}
                        error={form.formState.errors.email?.message}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FlowFormAlert message={formError} />

              <FlowButton type="submit" loading={isLoading} loadingLabel="Sending…">
                Send reset instructions
              </FlowButton>
            </form>
          </Form>

          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-muted-foreground">
            Remember your password?
            <Link
              to="/login"
              className="press tap-target inline-flex items-center rounded-lg px-1 font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Sign in
            </Link>
          </p>
        </>
      ) : (
        <div className="space-y-5 rise-in" role="status" aria-live="polite">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 text-success">
              <MailCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-sm text-muted-foreground">Request noted for</p>
            <p className="-mt-2 max-w-full break-all text-base font-semibold text-foreground">
              {submittedEmail}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Password reset by email is not available yet. Our help center can change your
              password securely for you.
            </p>
          </div>

          <Link
            to="/help"
            className="press-sm flex min-h-[64px] items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-sm font-semibold text-foreground">Contact the help center</span>
              <span className="block text-sm text-muted-foreground">
                Get help changing your password
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>

          <div className="space-y-3">
            <FlowButton type="button" onClick={() => navigate("/login")}>
              Back to sign in
            </FlowButton>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSubmittedEmail(null)}
              className="press h-11 w-full rounded-xl text-sm font-semibold text-primary"
            >
              Use a different email
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
