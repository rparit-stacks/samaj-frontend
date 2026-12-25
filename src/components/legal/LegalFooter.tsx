import { Clock, FileText, MapPin, HelpCircle, Mail, MessageCircle, Phone, ShieldCheck, ShieldAlert, UserX } from "lucide-react";
import { ContactRow } from "@/components/ContactRows";
import { LEGAL } from "@/lib/legalConfig";

const S = LEGAL.support;

const SIBLINGS = [
  { to: LEGAL.urls.privacy, label: "Privacy policy", hint: "How we handle your data", icon: ShieldCheck, tone: "bg-primary/10 text-primary" },
  { to: LEGAL.urls.terms, label: "Terms of service", hint: "Rules of use", icon: FileText, tone: "bg-muted text-muted-foreground" },
  { to: LEGAL.urls.childSafety, label: "Child safety standards", hint: "Our stance against child exploitation", icon: ShieldAlert, tone: "bg-accent/10 text-accent" },
  { to: LEGAL.urls.help, label: "Help centre", hint: "Answers and support", icon: HelpCircle, tone: "bg-secondary/20 text-secondary-foreground" },
  { to: LEGAL.urls.deleteAccount, label: "Delete your account", hint: "Steps and what happens to your data", icon: UserX, tone: "bg-destructive/10 text-destructive" },
] as const;

export function LegalContactBlock() {
  return (
    <section aria-labelledby="legal-contact" className="space-y-3">
      <h2 id="legal-contact" className="px-1 text-xl font-bold">Contact us</h2>
      <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
        <ContactRow icon={Phone} label="Call us" value={S.phoneDisplay} href={S.phoneTel} />
        <ContactRow icon={MessageCircle} tone="bg-success/15 text-success" label="WhatsApp" value={S.phoneDisplay} href={S.whatsappUrl} external />
        <ContactRow icon={Mail} label="Email" value={S.email} href={`mailto:${S.email}`} />
        <ContactRow icon={MapPin} tone="bg-secondary/20 text-secondary-foreground" label={LEGAL.orgName} value={S.addressLines.join(", ")} />
        <ContactRow icon={Clock} tone="bg-accent/10 text-accent" label="Office hours" value={S.officeHours} />
      </div>
    </section>
  );
}

/** Links to the sibling legal pages (current page excluded) and the contact block. */
export function LegalFooter({ currentPath, showContact = true }: { currentPath: string; showContact?: boolean }) {
  const siblings = SIBLINGS.filter((s) => s.to !== currentPath);
  return (
    <footer className="mt-12 space-y-8">
      {showContact && <LegalContactBlock />}
      <section aria-labelledby="legal-related" className="space-y-3">
        <h2 id="legal-related" className="px-1 text-xl font-bold">Related pages</h2>
        <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
          {siblings.map((s) => (
            <ContactRow key={s.to} icon={s.icon} tone={s.tone} label={s.hint} value={s.label} to={s.to} />
          ))}
        </div>
      </section>
      <p className="px-1 text-center text-sm text-muted-foreground">
        &copy; {new Date().getFullYear()} {LEGAL.orgName}
      </p>
    </footer>
  );
}
