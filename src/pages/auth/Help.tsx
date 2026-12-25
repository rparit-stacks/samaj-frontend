import { useMemo, useState } from "react";
import { Mail, MapPin, MessageCircle, Phone, Clock, Search, SearchX, X } from "lucide-react";
import { LegalPage } from "@/components/auth/LegalPage";
import { ContactRow } from "@/components/ContactRows";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { LEGAL } from "@/lib/legalConfig";

interface Faq {
  q: string;
  a: string;
}

interface FaqGroup {
  title: string;
  items: Faq[];
}

const GROUPS: FaqGroup[] = [
  {
    title: "Sign in and account",
    items: [
      {
        q: "I didn't receive my OTP code. What do I do?",
        a: `Check your spam/junk folder if using email. You can request a new code with "Resend code" after 30 seconds. If it still doesn't arrive, contact ${LEGAL.support.email}.`,
      },
      {
        q: "How do I reset my password?",
        a: `Go to the login screen and tap "Forgot Password?". If self-serve reset isn't available, our support team at ${LEGAL.support.email} will help you securely reset it.`,
      },
      {
        q: "I signed up with Google — can I also set a password?",
        a: `Contact support at ${LEGAL.support.email} to link a password to a Google-created account.`,
      },
      {
        q: "How do I delete my account?",
        a: "Go to Settings → Account → Delete Account, or follow the steps on the Account Deletion page linked below. Deletion is permanent and removes your profile data per our Privacy Policy.",
      },
    ],
  },
  {
    title: "Privacy and safety",
    items: [
      {
        q: "Who can see my profile in the directory or matrimony section?",
        a: "You control this from Settings → Privacy. You can restrict visibility to community members only, or hide specific fields.",
      },
      {
        q: "Why does the app ask for location?",
        a: "Only when you tap Add location on a post. We show a short explanation first, then the system permission. Location is approximate (city/area) for the post label — we do not track you in the background. You can type a place manually instead.",
      },
      {
        q: "Is the app for adults only?",
        a: `Yes. ${LEGAL.appName} is intended for users aged ${LEGAL.minimumAge} and above.`,
      },
    ],
  },
];

const S = LEGAL.support;

export default function Help() {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return GROUPS;
    return GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((i) => i.q.toLowerCase().includes(term) || i.a.toLowerCase().includes(term)),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <LegalPage
      title="Help Center"
      updated={LEGAL.lastUpdated}
      hideToc
      hideContact
      prose={false}
      intro={
        <div className="relative mt-6">
          <label htmlFor="help-search" className="sr-only">Search help</label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id="help-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions, e.g. OTP or password"
            autoComplete="off"
            className="pl-12 pr-12"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="press tap-target absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-8" aria-live="polite">
        {groups.length === 0 ? (
          <div role="status" className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center shadow-card">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <SearchX className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">No matching questions</h2>
            <p className="mt-1 text-sm text-muted-foreground">Try a different word, or contact us below.</p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.title} aria-labelledby={`faq-${g.title}`} className="space-y-3">
              <h2 id={`faq-${g.title}`} className="px-1 text-xl font-bold">{g.title}</h2>
              <Accordion
                type="single"
                collapsible
                className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card"
              >
                {g.items.map((item) => (
                  <AccordionItem key={item.q} value={item.q} className="border-b-0">
                    <AccordionTrigger className="press min-h-[56px] gap-3 px-4 py-3 text-left text-base hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-muted-foreground">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4 text-base leading-relaxed text-muted-foreground">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ))
        )}

        <section aria-labelledby="help-contact" className="space-y-3">
          <div className="px-1">
            <h2 id="help-contact" className="text-xl font-bold">Still need help? Contact us</h2>
            <p className="mt-1 text-sm text-muted-foreground">Our team replies during office hours.</p>
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            <ContactRow icon={Mail} label="Email support" value={S.email} href={`mailto:${S.email}`} />
            <ContactRow icon={Phone} label="Call support" value={S.phoneDisplay} href={S.phoneTel} />
            <ContactRow icon={MessageCircle} tone="bg-success/15 text-success" label="WhatsApp" value={S.phoneDisplay} href={S.whatsappUrl} external />
            <ContactRow icon={Clock} tone="bg-accent/10 text-accent" label="Office hours" value={S.officeHours} />
            <ContactRow icon={MapPin} tone="bg-secondary/20 text-secondary-foreground" label={LEGAL.orgName} value={S.addressLines.join(", ")} />
          </div>
        </section>
      </div>
    </LegalPage>
  );
}
