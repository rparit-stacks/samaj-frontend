import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Car, Droplets, Heart, HelpCircle, Loader2, Send, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { emergencyApi, type EmergencyItem } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

const emergencyTypes = [
  { id: "BLOOD", label: "Blood needed", icon: Droplets },
  { id: "MEDICAL", label: "Medical", icon: Heart },
  { id: "ACCIDENT", label: "Accident", icon: Car },
  { id: "OTHER", label: "Other", icon: HelpCircle },
];

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const digits = (s: string) => s.replace(/\D/g, "");

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface FormProps {
  onClose: () => void;
  onCreated: (created: EmergencyItem) => void;
}

/** The one create-emergency form (used by the /emergency sheet and the /emergency/create deep link). */
function EmergencyForm({ onClose, onCreated }: FormProps) {
  const [emergencyType, setEmergencyType] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("India");
  const [landmark, setLandmark] = useState("");
  const [locationDescription, setLocationDescription] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [touched, setTouched] = useState(false);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const sending = useRef(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const errors = {
    title: title.trim() ? null : "Add a short title, e.g. what is needed.",
    description: description.trim() ? null : "Describe the situation so people can help.",
    city: city.trim() ? null : "Enter the city.",
    state: state.trim() ? null : "Enter the state.",
    country: country.trim() ? null : "Enter the country.",
    phone: contactPhone && (digits(contactPhone).length < 7 || digits(contactPhone).length > 15) ? "Enter a valid phone number." : null,
    whatsapp:
      contactWhatsapp && (digits(contactWhatsapp).length < 7 || digits(contactWhatsapp).length > 15)
        ? "Enter a valid WhatsApp number."
        : null,
    email: contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()) ? "Enter a valid email address." : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const show = (k: keyof typeof errors) => (touched ? errors[k] : null);

  const createMutation = useMutation({
    mutationFn: () => {
      const finalDescription =
        emergencyType === "BLOOD" && bloodGroup
          ? `${description.trim()}\n\nBlood group required: ${bloodGroup}`
          : description.trim();
      return emergencyApi.create({
        type: emergencyType || "OTHER",
        title: title.trim(),
        description: finalDescription,
        area: area || undefined,
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        landmark: landmark || undefined,
        locationDescription: locationDescription || undefined,
        emergencyAt: new Date().toISOString(),
        contactPhone: contactPhone || undefined,
        contactWhatsapp: contactWhatsapp || undefined,
        contactEmail: contactEmail || undefined,
        allowPhone: !!contactPhone,
        allowWhatsapp: !!contactWhatsapp,
        allowEmail: !!contactEmail,
      });
    },
    onSuccess: async (created: EmergencyItem) => {
      await qc.invalidateQueries({ queryKey: ["emergencies"] });
      toast({ title: "Alert sent", description: "Your request is now visible to the community." });
      onCreated(created);
    },
    onError: (err) => {
      setStep("form");
      toast({
        title: "Could not send your alert",
        description: `${friendlyErrorText(err)} Your details are still here, please try again.`,
        variant: "destructive",
      });
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  const busy = createMutation.isPending;

  const review = () => {
    setTouched(true);
    if (hasErrors) {
      toast({ title: "Check the highlighted fields", description: "Some required details are missing.", variant: "destructive" });
      return;
    }
    setStep("confirm");
  };

  const send = () => {
    if (sending.current) return;
    sending.current = true;
    createMutation.mutate();
  };

  const err = (k: keyof typeof errors) => {
    const m = show(k);
    return m ? (
      <p id={`ce-${k}-err`} role="alert" className="text-sm text-destructive">
        {m}
      </p>
    ) : null;
  };

  const typeLabel = emergencyTypes.find((t) => t.id === emergencyType)?.label ?? "Other";
  const footerClass =
    "sticky bottom-0 z-10 -mx-5 flex flex-col-reverse gap-3 border-t border-border bg-background px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:flex-row sm:justify-end sm:gap-2 sm:px-6 sm:pb-3 [&>button]:w-full sm:[&>button]:w-auto";

  if (step === "confirm") {
    const summary = [
      ["Type", emergencyType === "BLOOD" && bloodGroup ? `${typeLabel} (${bloodGroup})` : typeLabel],
      ["Where", [area.trim(), city.trim(), state.trim()].filter(Boolean).join(", ")],
      ["Contact", [contactPhone && "Call", contactWhatsapp && "WhatsApp", contactEmail && "Email"].filter(Boolean).join(", ") || "None added"],
    ];
    return (
      <div className="contents">
        <DialogHeader>
          <DialogTitle>Send this alert?</DialogTitle>
          <DialogDescription>
            Your request, location and the contact details you added will be visible to Samaj members, who can call or message you.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
          <p className="text-base font-semibold text-foreground">{title.trim()}</p>
          <dl className="space-y-1.5 text-sm">
            {summary.map(([k, v]) => (
              <div key={k} className="flex gap-3">
                <dt className="w-16 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0 flex-1 text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={footerClass}>
          <Button type="button" variant="outline" className="press min-h-[48px]" disabled={busy} onClick={() => setStep("form")}>
            Keep editing
          </Button>
          <Button
            type="button"
            className="press min-h-[48px] bg-emergency text-emergency-foreground hover:bg-emergency/90"
            disabled={busy}
            onClick={send}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
            {busy ? "Sending" : "Send alert"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        review();
      }}
    >
      <DialogHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emergency/10 text-emergency">
            <Siren className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <DialogTitle>Ask your samaj for help</DialogTitle>
            <DialogDescription>Takes about a minute. For a life-threatening emergency, call 108 first.</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="space-y-6">
        <div className="space-y-4">
          <SectionTitle title="What happened?" hint="Pick the closest type." />
          <div role="radiogroup" aria-label="Emergency type" className="grid grid-cols-2 gap-3">
            {emergencyTypes.map((t) => {
              const on = emergencyType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setEmergencyType(t.id)}
                  className={cn(
                    "press flex min-h-[72px] items-center gap-3 rounded-xl border-2 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-emergency bg-emergency/5" : "border-border bg-card",
                  )}
                >
                  <t.icon className={cn("h-6 w-6 shrink-0", on ? "text-emergency" : "text-muted-foreground")} aria-hidden />
                  <span className="text-sm font-semibold text-foreground">{t.label}</span>
                </button>
              );
            })}
          </div>

          {emergencyType === "BLOOD" && (
            <div className="space-y-2">
              <Label id="ce-blood-label">Blood group needed (optional)</Label>
              <div role="radiogroup" aria-labelledby="ce-blood-label" className="grid grid-cols-4 gap-3">
                {bloodGroups.map((bg) => {
                  const on = bloodGroup === bg;
                  return (
                    <button
                      key={bg}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setBloodGroup(on ? "" : bg)}
                      className={cn(
                        "press min-h-[48px] rounded-xl border-2 text-base font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        on ? "border-emergency bg-emergency/5" : "border-border bg-card",
                      )}
                    >
                      {bg}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="ce-title">Title</Label>
            <Input
              id="ce-title"
              placeholder="e.g. O+ blood needed urgently"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!show("title")}
              aria-describedby={show("title") ? "ce-title-err" : undefined}
            />
            {err("title")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ce-desc">Details</Label>
            <Textarea
              id="ce-desc"
              rows={4}
              placeholder="e.g. Patient name, hospital, what is needed and by when"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={!!show("description")}
              aria-describedby={show("description") ? "ce-description-err" : undefined}
            />
            {err("description")}
          </div>
        </div>

        <div className="space-y-4 border-t border-border pt-6">
          <SectionTitle title="Where is it?" hint="Helps nearby members find you." />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ce-city">City</Label>
              <Input id="ce-city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!show("city")} />
              {err("city")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ce-state">State</Label>
              <Input id="ce-state" autoComplete="address-level1" value={state} onChange={(e) => setState(e.target.value)} aria-invalid={!!show("state")} />
              {err("state")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ce-country">Country</Label>
              <Input id="ce-country" autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} aria-invalid={!!show("country")} />
              {err("country")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ce-area">Area (optional)</Label>
              <Input id="ce-area" value={area} onChange={(e) => setArea(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ce-landmark">Landmark (optional)</Label>
            <Input id="ce-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ce-location">Place details (optional)</Label>
            <Input
              id="ce-location"
              placeholder="e.g. Hospital name, floor, room number"
              value={locationDescription}
              onChange={(e) => setLocationDescription(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-border pt-6">
          <SectionTitle title="How can people reach you?" hint="Add at least one so helpers can contact you quickly." />
          <div className="space-y-2">
            <Label htmlFor="ce-phone">Call number (optional)</Label>
            <Input
              id="ce-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 98765 43210"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              aria-invalid={!!show("phone")}
            />
            {err("phone")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ce-whatsapp">WhatsApp number (optional)</Label>
            <Input
              id="ce-whatsapp"
              type="tel"
              inputMode="tel"
              placeholder="e.g. 98765 43210"
              value={contactWhatsapp}
              onChange={(e) => setContactWhatsapp(e.target.value)}
              aria-invalid={!!show("whatsapp")}
            />
            {err("whatsapp")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ce-email">Email (optional)</Label>
            <Input
              id="ce-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="e.g. name@example.com"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              aria-invalid={!!show("email")}
            />
            {err("email")}
          </div>
        </div>
      </div>

      <div className={footerClass}>
        <Button type="button" variant="outline" className="press min-h-[48px]" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="press min-h-[48px] bg-emergency text-emergency-foreground hover:bg-emergency/90" disabled={busy}>
          <Send className="h-4 w-4" aria-hidden />
          Send alert
        </Button>
      </div>
    </form>
  );
}

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (created: EmergencyItem) => void;
}

/** Bottom sheet on phones, centred card from `sm` up. Content unmounts on close so the form starts fresh. */
export function CreateEmergencySheet({ open, onOpenChange, onCreated }: SheetProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <EmergencyForm
          onClose={() => onOpenChange(false)}
          onCreated={(created) => {
            onOpenChange(false);
            onCreated?.(created);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
