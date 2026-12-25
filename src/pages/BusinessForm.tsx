import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { businessApi, type BusinessFormData } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { APP_PAGE_CONTAINER } from "@/lib/pageLayout";
import { Briefcase, Loader2, Phone, MapPin, ImageIcon, type LucideIcon } from "lucide-react";
import { BUSINESS_CATEGORIES, BusinessFormSkeleton } from "@/components/business/business-parts";
import { BusinessPhotoField } from "@/components/business/BusinessPhotoField";

interface FormState {
  name: string;
  description: string;
  category: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  website: string;
}

const empty: FormState = { name: "", description: "", category: "", phone: "", email: "", address: "", city: "", website: "" };

type Errors = Partial<Record<keyof FormState, string>>;

function normalizeWebsite(raw: string): string {
  const v = raw.trim();
  return v && !/^https?:\/\//i.test(v) ? `https://${v}` : v;
}

function validate(f: FormState): Errors {
  const e: Errors = {};
  const name = f.name.trim();
  if (!name) e.name = "Enter your business name.";
  else if (name.length < 2) e.name = "The name must be at least 2 characters.";
  const phone = f.phone.trim();
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (!/^[+\d\s\-()]+$/.test(phone) || digits.length < 7 || digits.length > 15)
      e.phone = "Enter a valid phone number with 7 to 15 digits, for example +91 98765 43210.";
  }
  const email = f.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = "Enter a valid email address, for example name@example.com.";
  const web = f.website.trim();
  if (web) {
    let ok = false;
    try {
      const u = new URL(normalizeWebsite(web));
      ok = /^https?:$/.test(u.protocol) && u.hostname.includes(".") && !/\s/.test(web);
    } catch { ok = false; }
    if (!ok) e.website = "Enter a valid website address, for example https://example.com.";
  }
  return e;
}

function Section({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} role="alert" className="text-sm text-destructive">{message}</p>;
}

export default function BusinessForm() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const keyboardInset = useKeyboardInset();

  const [form, setForm] = useState<FormState>(empty);
  const [photos, setPhotos] = useState<string[]>([]);
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const initialSnapshot = useRef<string | null>(isEdit ? null : JSON.stringify({ form: empty, photos: [] }));

  const { data: existing, isLoading: loadingExisting, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["business", "my", id],
    queryFn: () => businessApi.getMine(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!existing) return;
    const next: FormState = {
      name: existing.name ?? "",
      description: existing.description ?? "",
      category: existing.category ?? "",
      phone: existing.phone ?? "",
      email: existing.email ?? "",
      address: existing.address ?? "",
      city: existing.city ?? "",
      website: existing.website ?? "",
    };
    const nextPhotos = existing.photos ?? [];
    setForm(next);
    setPhotos(nextPhotos);
    initialSnapshot.current = JSON.stringify({ form: next, photos: nextPhotos });
  }, [existing]);

  const snapshot = JSON.stringify({ form, photos });
  const dirty = initialSnapshot.current !== null && snapshot !== initialSnapshot.current && !saved;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const onDone = (title: string, description: string) => {
    setSaved(true);
    queryClient.invalidateQueries({ queryKey: ["business"] });
    toast({ title, description });
    navigate("/business/my");
  };

  const createMutation = useMutation({
    mutationFn: (data: BusinessFormData) => businessApi.create(data),
    onSuccess: () => onDone("Submitted for review", "Your listing will go live once approved."),
    onError: (err) => toast({ title: "Could not create the listing", description: friendlyErrorText(err), variant: "destructive" }),
  });
  const updateMutation = useMutation({
    mutationFn: (data: BusinessFormData) => businessApi.update(id!, data),
    onSuccess: () => onDone("Listing updated", "Changes will be reviewed before going live."),
    onError: (err) => toast({ title: "Could not update the listing", description: friendlyErrorText(err), variant: "destructive" }),
  });
  const submitting = createMutation.isPending || updateMutation.isPending;

  const allErrors = validate(form);
  const shown = (k: keyof FormState) => (submitted || touched[k] ? allErrors[k] : undefined);
  const touch = (k: keyof FormState) => () => setTouched((p) => ({ ...p, [k]: true }));
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const goBack = useCallback(() => navigate(isEdit ? "/business/my" : "/business"), [navigate, isEdit]);

  const handleCancel = async () => {
    if (dirty && !(await confirm({ title: "Discard changes?", description: "Your unsaved changes will be lost.", confirmLabel: "Discard", destructive: true }))) return;
    goBack();
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setSubmitted(true);
    const keys = Object.keys(allErrors) as (keyof FormState)[];
    if (keys.length) {
      toast({ title: "Please fix the highlighted fields.", variant: "destructive" });
      document.getElementById(`biz-${keys[0]}`)?.focus();
      return;
    }
    if (mediaBusy) {
      toast({ title: "Please wait for uploads to finish.", variant: "destructive" });
      return;
    }
    const payload: BusinessFormData = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      category: form.category || undefined,
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
      city: form.city.trim() || undefined,
      website: normalizeWebsite(form.website) || undefined,
      photos: photos.filter(Boolean),
    };
    if (isEdit) updateMutation.mutate(payload);
    else createMutation.mutate(payload);
  };

  const title = isEdit ? "Edit listing" : "Add your business";

  if (isEdit && loadingExisting) {
    return (
      <AppLayout title={title} backTo="/business/my">
        <div className={APP_PAGE_CONTAINER}><BusinessFormSkeleton /></div>
      </AppLayout>
    );
  }
  if (isEdit && (isError || !existing)) {
    return (
      <AppLayout title={title} backTo="/business/my">
        <div className={APP_PAGE_CONTAINER}>
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const invalid = (k: keyof FormState) => (shown(k) ? true : undefined);

  return (
    <AppLayout title={title} backTo={isEdit ? "/business/my" : "/business"}>
      <form onSubmit={handleSubmit} noValidate className={cn(APP_PAGE_CONTAINER, "space-y-4 pb-48 md:pb-10")}>
        <p className="text-sm text-muted-foreground">
          {isEdit ? "Changes go back to review before they are published." : "New listings are reviewed by admins before they go live."}
        </p>

        <Section icon={Briefcase} title="Basics" subtitle="What your business is">
          <div className="space-y-2">
            <Label htmlFor="biz-name">Business name</Label>
            <Input id="biz-name" value={form.name} onChange={set("name")} onBlur={touch("name")} maxLength={200}
              placeholder="e.g. Sharma Electronics" aria-invalid={invalid("name")} aria-describedby="biz-name-err" autoComplete="organization" />
            <FieldError id="biz-name-err" message={shown("name")} />
          </div>

          <div className="space-y-2">
            <Label id="biz-cat-label">Category (optional)</Label>
            <div role="radiogroup" aria-labelledby="biz-cat-label" className="flex flex-wrap gap-2">
              {BUSINESS_CATEGORIES.map((c) => {
                const active = form.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setForm((f) => ({ ...f, category: active ? "" : c }))}
                    className={cn(
                      "press inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground active:bg-muted",
                    )}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">Tap again to clear your choice.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="biz-description">Description (optional)</Label>
            <Textarea id="biz-description" value={form.description} onChange={set("description")} rows={4} maxLength={2000}
              placeholder="e.g. Home appliances, repairs and free delivery within the city" />
            <p className="text-right text-sm tabular-nums text-muted-foreground">{form.description.length} / 2000</p>
          </div>
        </Section>

        <Section icon={Phone} title="Contact" subtitle="How customers reach you">
          <div className="space-y-2">
            <Label htmlFor="biz-phone">Phone number (optional)</Label>
            <Input id="biz-phone" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} onBlur={touch("phone")} maxLength={20}
              placeholder="e.g. +91 98765 43210" aria-invalid={invalid("phone")} aria-describedby="biz-phone-hint biz-phone-err" autoComplete="tel" />
            <p id="biz-phone-hint" className="text-sm text-muted-foreground">Used for the Call and WhatsApp buttons on your listing.</p>
            <FieldError id="biz-phone-err" message={shown("phone")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="biz-email">Email (optional)</Label>
            <Input id="biz-email" type="email" inputMode="email" value={form.email} onChange={set("email")} onBlur={touch("email")} maxLength={200}
              placeholder="e.g. hello@yourshop.in" aria-invalid={invalid("email")} aria-describedby="biz-email-err" autoComplete="email" />
            <FieldError id="biz-email-err" message={shown("email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="biz-website">Website (optional)</Label>
            <Input id="biz-website" type="url" inputMode="url" value={form.website} onChange={set("website")} onBlur={touch("website")} maxLength={500}
              placeholder="e.g. https://yourshop.in" aria-invalid={invalid("website")} aria-describedby="biz-website-err" autoCapitalize="none" autoCorrect="off" />
            <FieldError id="biz-website-err" message={shown("website")} />
          </div>
        </Section>

        <Section icon={MapPin} title="Location" subtitle="Where to find you">
          <div className="space-y-2">
            <Label htmlFor="biz-city">City (optional)</Label>
            <Input id="biz-city" value={form.city} onChange={set("city")} maxLength={100} placeholder="e.g. Jaipur" autoComplete="address-level2" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="biz-address">Full address (optional)</Label>
            <Textarea id="biz-address" value={form.address} onChange={set("address")} rows={3} maxLength={500}
              placeholder="e.g. Shop 12, MI Road, near the bus stand" autoComplete="street-address" />
            <p className="text-sm text-muted-foreground">Visitors can open this address in maps.</p>
          </div>
        </Section>

        <Section icon={ImageIcon} title="Media" subtitle="Photos of your business">
          <BusinessPhotoField photos={photos} setPhotos={setPhotos} onBusyChange={setMediaBusy} />
        </Section>

        {/* Sticky action bar, above the mobile nav and the keyboard */}
        <div
          className="fixed inset-x-0 z-40 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur md:sticky md:bottom-0 md:inset-x-auto md:-mx-6 md:px-6"
          style={{ bottom: keyboardInset > 0 ? 0 : "calc(3.75rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="mx-auto flex max-w-2xl gap-3">
            <Button type="button" variant="outline" className="press h-12 flex-1" onClick={handleCancel} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" className="press h-12 flex-[2] gap-2" disabled={submitting || mediaBusy}>
              {(submitting || mediaBusy) && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? (isEdit ? "Saving" : "Submitting") : mediaBusy ? "Uploading" : isEdit ? "Save changes" : "Submit for review"}
            </Button>
          </div>
        </div>
      </form>
      {confirmDialog}
    </AppLayout>
  );
}
