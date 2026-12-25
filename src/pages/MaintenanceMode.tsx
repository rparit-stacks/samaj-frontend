import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Mail, Phone, RefreshCw, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactRow } from "@/components/ContactRows";
import { fetchSetupStatus } from "@/lib/api";
import { LEGAL } from "@/lib/legalConfig";

const RETRY_SECONDS = 30;
const DEFAULT_MESSAGE = "The site is temporarily under maintenance. Please check back soon.";

export default function MaintenanceMode() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const message = searchParams.get("message") || DEFAULT_MESSAGE;

  const [checking, setChecking] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RETRY_SECONDS);
  const [status, setStatus] = useState<string | null>(null);
  const busy = useRef(false);

  const recheck = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    setStatus(null);
    try {
      await fetchSetupStatus(); // lightweight public call: succeeds only when the API is serving again
      navigate("/", { replace: true });
    } catch {
      setStatus("Still under maintenance. We will check again shortly.");
      setSecondsLeft(RETRY_SECONDS);
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, [navigate]);

  // Auto-retry every 30 s with a visible countdown.
  useEffect(() => {
    if (checking) return;
    const t = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [checking]);

  useEffect(() => {
    if (secondsLeft === 0) void recheck();
  }, [secondsLeft, recheck]);

  const S = LEGAL.support;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 pb-safe-bottom pt-safe-top">
      <div className="w-full max-w-md py-10 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary/20 text-secondary-foreground shadow-card">
          <Wrench className="h-10 w-10" aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">We&apos;ll be back soon</h1>
        <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-muted-foreground">{message}</p>

        <Button onClick={() => void recheck()} disabled={checking} size="lg" className="press mt-8 h-12 w-full gap-2 text-base">
          {checking ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-5 w-5" aria-hidden="true" />}
          Try again
        </Button>
        <p role="status" aria-live="polite" className="mt-3 min-h-[20px] text-sm text-muted-foreground">
          {checking ? "Checking…" : (status ?? "") + ` Next check in ${secondsLeft}s`}
        </p>

        <section aria-labelledby="mt-urgent" className="mt-10 text-left">
          <h2 id="mt-urgent" className="px-1 text-base font-semibold">Urgent matter? Contact our support team</h2>
          <div className="mt-3 divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            <ContactRow icon={Phone} label="Call us" value={S.phoneDisplay} href={S.phoneTel} />
            <ContactRow icon={Mail} label="Email" value={S.email} href={`mailto:${S.email}`} />
          </div>
        </section>
      </div>
    </main>
  );
}
