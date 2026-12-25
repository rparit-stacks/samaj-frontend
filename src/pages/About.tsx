import { Clock, Eye, FileText, Heart, HelpCircle, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Target } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ContactRow } from "@/components/ContactRows";
import { LEGAL } from "@/lib/legalConfig";

const PURPOSE = [
  {
    icon: Target,
    tone: "bg-primary/10 text-primary",
    title: "Mission",
    text: "To strengthen community bonds, preserve cultural heritage, and support members in their personal and professional growth through collaborative initiatives.",
  },
  {
    icon: Eye,
    tone: "bg-secondary/20 text-secondary-foreground",
    title: "Vision",
    text: "A globally connected community that empowers its members while staying rooted in traditions, creating opportunities for generations to come.",
  },
  {
    icon: Heart,
    tone: "bg-accent/10 text-accent",
    title: "Values",
    text: "Unity, Integrity, Service, Respect for Elders, Cultural Preservation, Education, and Mutual Support form the pillars of our community.",
  },
];

const S = LEGAL.support;

export default function About() {
  return (
    <AppLayout title="About">
      <div className="mx-auto w-full max-w-3xl space-y-8 p-4 md:p-6">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-primary p-6 text-center text-primary-foreground shadow-card md:p-10">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-secondary shadow-sm">
            <span className="text-4xl font-bold text-secondary-foreground" aria-hidden="true">स</span>
          </div>
          <h1 className="mb-2 text-2xl font-bold md:text-3xl">Samaj Community</h1>
          <p className="mb-3 text-lg opacity-95">United in Heritage, Strong in Unity</p>
          <p className="mx-auto max-w-xl text-sm leading-relaxed opacity-90 md:text-base">
            A community connected by shared values, traditions, and a commitment to mutual support and cultural preservation.
          </p>
        </section>

        <section aria-labelledby="about-purpose" className="space-y-3">
          <h2 id="about-purpose" className="px-1 text-xl font-bold">Our purpose</h2>
          <div className="space-y-3">
            {PURPOSE.map((p, i) => (
              <article
                key={p.title}
                className="rise-in flex gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-card"
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${p.tone}`}>
                  <p.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="about-contact" className="space-y-3">
          <h2 id="about-contact" className="px-1 text-xl font-bold">Contact us</h2>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            <ContactRow icon={Phone} label="Call us" value={S.phoneDisplay} href={S.phoneTel} />
            <ContactRow
              icon={MessageCircle}
              tone="bg-success/15 text-success"
              label="WhatsApp"
              value={S.phoneDisplay}
              href={S.whatsappUrl}
              external
            />
            <ContactRow icon={Mail} label="Email" value={S.email} href={`mailto:${S.email}`} />
            <ContactRow icon={MapPin} tone="bg-secondary/20 text-secondary-foreground" label="Head office" value={S.addressLines.join(", ")} />
            <ContactRow icon={Clock} tone="bg-accent/10 text-accent" label="Office hours" value={S.officeHours} />
          </div>
        </section>

        <section aria-labelledby="about-more" className="space-y-3">
          <h2 id="about-more" className="px-1 text-xl font-bold">More information</h2>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            <ContactRow icon={HelpCircle} label="Need assistance?" value="Help centre" to={LEGAL.urls.help} />
            <ContactRow icon={ShieldCheck} label="How we handle your data" value="Privacy policy" to={LEGAL.urls.privacy} />
            <ContactRow icon={FileText} tone="bg-muted text-muted-foreground" label="Rules of use" value="Terms of service" to={LEGAL.urls.terms} />
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
