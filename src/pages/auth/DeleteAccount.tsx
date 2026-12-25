import { Link } from "react-router-dom";
import { AlertTriangle, Mail, Settings as SettingsIcon } from "lucide-react";
import { LegalPage } from "@/components/auth/LegalPage";
import { buttonVariants } from "@/components/ui/button";
import { LEGAL } from "@/lib/legalConfig";
import { cn } from "@/lib/utils";

/**
 * Public account-deletion resource required by Google Play
 * (Data safety → Account deletion URL). Must work without login.
 */
export default function DeleteAccount() {
  const { support } = LEGAL;

  return (
    <LegalPage
      title="Delete your account"
      updated={LEGAL.lastUpdated}
      intro={
        <>
          <div role="note" className="mt-6 flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-base leading-relaxed text-foreground/90">
              Deleting your account cannot be undone. Deleted accounts cannot be restored.
            </p>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              to="/settings#account"
              className={cn(buttonVariants({ variant: "destructive", size: "lg" }), "press h-12 w-full gap-2 text-base")}
            >
              <SettingsIcon className="h-5 w-5" aria-hidden="true" />
              Delete from the App
            </Link>
            <a
              href={`mailto:${support.email}?subject=${encodeURIComponent("Delete my Samaj account")}`}
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "press h-12 w-full gap-2 text-base")}
            >
              <Mail className="h-5 w-5" aria-hidden="true" />
              Request by email
            </a>
          </div>
        </>
      }
    >
      <section>
        <h2>Overview</h2>
        <p>
          You can permanently delete your {LEGAL.appName} account and the personal data associated
          with it. This page explains how — both inside the App and if you no longer have access to
          the App. Google Play requires this information to be publicly available.
        </p>
      </section>

      <section>
        <h2>Option 1 — Delete from inside the App (recommended)</h2>
        <ol>
          <li>Open the {LEGAL.appName} app and sign in with your account.</li>
          <li>
            Go to <strong>Settings</strong> (profile / account menu).
          </li>
          <li>
            Open the <strong>Account</strong> tab.
          </li>
          <li>
            Tap <strong>Delete Account</strong> under Danger Zone.
          </li>
          <li>Confirm deletion in the dialog. This cannot be undone.</li>
        </ol>
        <p>
          Deep link while logged in:{" "}
          <Link to="/settings#account">
            {LEGAL.website}/settings#account
          </Link>
        </p>
      </section>

      <section>
        <h2>Option 2 — Request deletion by email</h2>
        <p>
          If you cannot sign in or have uninstalled the App, email us from your{" "}
          <strong>registered email address</strong>:
        </p>
        <ul>
          <li>
            To: <a href={`mailto:${support.email}`}>{support.email}</a>
          </li>
          <li>
            Subject: <strong>Delete my Samaj account</strong>
          </li>
          <li>
            Body: include your full name, registered phone number (if any), and a clear request to
            delete your account.
          </li>
        </ul>
        <p>
          We will verify ownership of the account and complete deletion within{" "}
          <strong>7 business days</strong> of a verified request (sooner when possible). You may
          also call <a href={support.phoneTel}>{support.phoneDisplay}</a> during {support.officeHours}.
        </p>
      </section>

      <section>
        <h2>What is deleted</h2>
        <ul>
          <li>Your login credentials and account profile.</li>
          <li>Directory / member profile fields and privacy preferences.</li>
          <li>Matrimony profile linked to your account (if any).</li>
          <li>Personal contact details (email, phone) associated with the account.</li>
          <li>Device push-notification tokens.</li>
          <li>Content that is solely yours may be removed or anonymised (see exceptions below).</li>
        </ul>
      </section>

      <section>
        <h2>What may be retained</h2>
        <ul>
          <li>
            Content you posted in shared community spaces may be anonymised (author name replaced)
            rather than instantly erased, so community history remains coherent.
          </li>
          <li>
            Limited records required for legal, security, fraud-prevention, accounting, or dispute
            resolution (e.g. donation/payment transaction IDs) may be kept as required by law.
          </li>
          <li>Aggregated, non-identifying analytics may remain.</li>
        </ul>
      </section>

      <section>
        <h2>Timeline</h2>
        <p>
          After an in-app deletion or a verified email request, personal data is deleted or
          anonymised within <strong>30 days</strong>. Backup copies may take a short additional
          period to expire. Deleted accounts cannot be restored.
        </p>
      </section>
    </LegalPage>
  );
}
