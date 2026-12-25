import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Banknote, Briefcase, FileText, Link2, Loader2, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { cn } from "@/lib/utils";
import { JOB_CATEGORIES, JOB_TYPES } from "@/lib/jobConstants";
import type { JobListingFormState } from "@/components/jobs/JobListingFormFields";

type Errors = Partial<Record<keyof JobListingFormState, string>>;
type Method = "link" | "email" | "phone";

const METHODS: { id: Method; label: string; hint: string; icon: LucideIcon; field: keyof JobListingFormState }[] = [
  { id: "link", label: "Website link", hint: "Open an application page", icon: Link2, field: "applyUrl" },
  { id: "email", label: "Email", hint: "Send CV by email", icon: Mail, field: "contactEmail" },
  { id: "phone", label: "Phone", hint: "Call or message", icon: Phone, field: "contactPhone" },
];

const FIELD_IDS: Record<keyof JobListingFormState, string> = {
  title: "job-title",
  company: "job-company",
  description: "job-desc",
  location: "job-location",
  jobType: "job-type",
  category: "job-category",
  requirements: "job-req",
  salaryMin: "job-smin",
  salaryMax: "job-smax",
  applyUrl: "job-url",
  contactEmail: "job-email",
  contactPhone: "job-phone",
  deadlineLocal: "job-deadline",
};

function Section({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0">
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
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

function ChipGroup({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly { label: string; value: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label id={`${id}-label`}>{label}</Label>
      <div id={id} role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const selected = value === o.value;
          return (
            <button
              key={o.value || "none"}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                "press inline-flex h-11 select-none items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function digitsOnly(v: string) {
  return v.replace(/[^\d]/g, "");
}

export function validateManageJob(form: JobListingFormState, methods: Record<Method, boolean>, initialDeadline: string): Errors {
  const e: Errors = {};
  const title = form.title.trim();
  if (!title) e.title = "Enter a job title.";
  else if (title.length < 3) e.title = "Title must be at least 3 characters.";
  if (!form.company.trim()) e.company = "Enter the company or organisation name.";
  if (!form.description.trim()) e.description = "Describe the role so people know what it involves.";

  const smin = form.salaryMin.trim() ? Number(form.salaryMin) : null;
  const smax = form.salaryMax.trim() ? Number(form.salaryMax) : null;
  if (smin !== null && (Number.isNaN(smin) || smin < 0)) e.salaryMin = "Enter a valid amount.";
  if (smax !== null && (Number.isNaN(smax) || smax < 0)) e.salaryMax = "Enter a valid amount.";
  if (!e.salaryMin && !e.salaryMax && smin !== null && smax !== null && smin > smax) {
    e.salaryMax = "The maximum must be at least the minimum.";
  }

  if (methods.link) {
    const u = form.applyUrl.trim();
    if (!u) e.applyUrl = "Enter the application link.";
    else if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u)) e.applyUrl = "Enter a full link starting with https://";
  }
  if (methods.email) {
    const m = form.contactEmail.trim();
    if (!m) e.contactEmail = "Enter the email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)) e.contactEmail = "Enter a valid email address.";
  }
  if (methods.phone) {
    const p = form.contactPhone.trim();
    const digits = p.replace(/\D/g, "");
    if (!p) e.contactPhone = "Enter the phone number.";
    else if (!/^\+?[\d\s()-]+$/.test(p) || digits.length < 7 || digits.length > 15) e.contactPhone = "Enter a valid phone number.";
  }

  if (form.deadlineLocal && form.deadlineLocal !== initialDeadline) {
    const day = form.deadlineLocal.slice(0, 10);
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    if (day < todayKey) e.deadlineLocal = "The deadline cannot be in the past.";
  }
  return e;
}

interface ManageJobFormProps {
  mode: "create" | "edit";
  initial: JobListingFormState;
  onSubmit: (form: JobListingFormState) => void;
  submitting: boolean;
  /** Set true once the save succeeded so the unsaved-changes guard stands down while navigating away. */
  saved: boolean;
  cancelTo: string;
  /** Optional block shown above the first section (status, feedback, review notes). */
  notice?: ReactNode;
}

export function ManageJobForm({ mode, initial, onSubmit, submitting, saved, cancelTo, notice }: ManageJobFormProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const keyboardInset = useKeyboardInset();
  const isEdit = mode === "edit";

  const [form, setForm] = useState<JobListingFormState>(initial);
  const [methods, setMethods] = useState<Record<Method, boolean>>({
    link: !!initial.applyUrl.trim(),
    email: !!initial.contactEmail.trim(),
    phone: !!initial.contactPhone.trim(),
  });
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof JobListingFormState, boolean>>>({});

  const patch = (p: Partial<JobListingFormState>) => setForm((f) => ({ ...f, ...p }));
  const touch = (k: keyof JobListingFormState) => () => setTouched((t) => ({ ...t, [k]: true }));

  const allErrors = useMemo(() => validateManageJob(form, methods, initial.deadlineLocal), [form, methods, initial.deadlineLocal]);
  const errors: Errors = {};
  (Object.keys(allErrors) as (keyof JobListingFormState)[]).forEach((k) => {
    if (submitted || touched[k]) errors[k] = allErrors[k];
  });

  const snapshot = JSON.stringify(form);
  const initialSnapshot = useMemo(() => JSON.stringify(initial), [initial]);
  const dirty = snapshot !== initialSnapshot && !saved;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const toggleMethod = (m: (typeof METHODS)[number]) => {
    const on = !methods[m.id];
    setMethods((s) => ({ ...s, [m.id]: on }));
    if (!on) {
      patch({ [m.field]: "" } as Partial<JobListingFormState>);
      setTouched((t) => ({ ...t, [m.field]: false }));
    } else {
      window.setTimeout(() => document.getElementById(FIELD_IDS[m.field])?.focus(), 50);
    }
  };

  const handleCancel = async () => {
    if (dirty && !(await confirm({ title: "Discard changes?", description: "Your unsaved changes will be lost.", confirmLabel: "Discard", destructive: true }))) return;
    navigate(cancelTo);
  };

  const handleSubmit = () => {
    setSubmitted(true);
    const keys = Object.keys(allErrors) as (keyof JobListingFormState)[];
    if (keys.length > 0) {
      toast({ title: "Please fix the highlighted fields.", variant: "destructive" });
      const order = Object.keys(FIELD_IDS) as (keyof JobListingFormState)[];
      const first = order.find((k) => allErrors[k]);
      if (first) {
        const el = document.getElementById(FIELD_IDS[first]);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.focus({ preventScroll: true });
      }
      return;
    }
    onSubmit(form);
  };

  const descLen = form.description.length;
  const salaryHelp = "Yearly amount in rupees. Leave both empty if you prefer not to share.";
  const deadlineDate = form.deadlineLocal.slice(0, 10);
  const descLabel = form.description.trim() ? `${descLen} characters` : "No text yet";

  return (
    <>
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-40 md:p-6 md:pb-6">
        {notice}

        <Section icon={Briefcase} title="Basics" subtitle="What the role is">
          <div className="space-y-2">
            <Label htmlFor="job-title">Job title</Label>
            <Input
              id="job-title"
              value={form.title}
              onChange={(e) => patch({ title: e.target.value })}
              onBlur={touch("title")}
              placeholder="e.g. Accounts assistant"
              maxLength={200}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "job-title-err" : undefined}
            />
            <FieldError id="job-title-err" message={errors.title} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-company">Company or organisation</Label>
            <Input
              id="job-company"
              value={form.company}
              onChange={(e) => patch({ company: e.target.value })}
              onBlur={touch("company")}
              placeholder="e.g. Sharma Traders"
              maxLength={200}
              aria-invalid={!!errors.company}
              aria-describedby={errors.company ? "job-company-err" : undefined}
            />
            <FieldError id="job-company-err" message={errors.company} />
          </div>
          <ChipGroup
            id="job-type"
            label="Job type (optional)"
            value={form.jobType}
            options={[{ label: "Not specified", value: "" }, ...JOB_TYPES.filter((t) => t.value !== "")]}
            onChange={(v) => patch({ jobType: v })}
          />
          <ChipGroup
            id="job-category"
            label="Category (optional)"
            value={form.category}
            options={[{ label: "Not specified", value: "" }, ...JOB_CATEGORIES.filter((c) => c.value !== "")]}
            onChange={(v) => patch({ category: v })}
          />
        </Section>

        <Section icon={FileText} title="Details" subtitle="Help people decide if it fits">
          <div className="space-y-2">
            <Label htmlFor="job-desc">Description</Label>
            <Textarea
              id="job-desc"
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
              onBlur={touch("description")}
              placeholder="e.g. Daily duties, working hours, who you are looking for"
              rows={6}
              aria-invalid={!!errors.description}
              aria-describedby={errors.description ? "job-desc-err" : "job-desc-help"}
            />
            <div className="flex items-start justify-between gap-3">
              {errors.description ? (
                <FieldError id="job-desc-err" message={errors.description} />
              ) : (
                <p id="job-desc-help" className="text-sm text-muted-foreground">
                  Be specific. Clear listings get approved faster.
                </p>
              )}
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground" aria-live="polite">
                {descLabel}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-req">Skills and requirements (optional)</Label>
            <Textarea
              id="job-req"
              value={form.requirements}
              onChange={(e) => patch({ requirements: e.target.value })}
              placeholder="e.g. Graduate, 2 years of experience, Hindi and English"
              rows={4}
            />
          </div>
        </Section>

        <Section icon={Banknote} title="Pay" subtitle="Optional, but it gets more replies">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-smin">Salary from (₹ per year)</Label>
              <Input
                id="job-smin"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.salaryMin}
                onChange={(e) => patch({ salaryMin: digitsOnly(e.target.value) })}
                onBlur={touch("salaryMin")}
                placeholder="e.g. 300000"
                aria-invalid={!!errors.salaryMin}
                aria-describedby={errors.salaryMin ? "job-smin-err" : undefined}
              />
              <FieldError id="job-smin-err" message={errors.salaryMin} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-smax">Salary up to (₹ per year)</Label>
              <Input
                id="job-smax"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.salaryMax}
                onChange={(e) => patch({ salaryMax: digitsOnly(e.target.value) })}
                onBlur={touch("salaryMax")}
                placeholder="e.g. 450000"
                aria-invalid={!!errors.salaryMax}
                aria-describedby={errors.salaryMax ? "job-smax-err" : undefined}
              />
              <FieldError id="job-smax-err" message={errors.salaryMax} />
            </div>
          </div>
          <p className="-mt-2 text-sm text-muted-foreground">{salaryHelp}</p>
        </Section>

        <Section icon={MapPin} title="Location" subtitle="Where the work happens">
          <div className="space-y-2">
            <Label htmlFor="job-location">City or area (optional)</Label>
            <Input
              id="job-location"
              value={form.location}
              onChange={(e) => patch({ location: e.target.value })}
              placeholder="e.g. Pune, or Remote"
              maxLength={200}
              aria-describedby="job-location-help"
            />
            <p id="job-location-help" className="text-sm text-muted-foreground">
              Write Remote if the job can be done from anywhere.
            </p>
          </div>
        </Section>

        <Section icon={Link2} title="How to apply" subtitle="Choose one or more ways to reach you">
          <div role="group" aria-label="Application methods" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {METHODS.map((m) => {
              const on = methods[m.id];
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleMethod(m)}
                  className={cn(
                    "press-sm flex min-h-[64px] select-none items-center gap-3 rounded-2xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-col sm:items-start",
                    on ? "border-primary bg-primary/5" : "border-input bg-card"
                  )}
                >
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", on ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary")}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="block text-sm text-muted-foreground">{m.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {methods.link && (
            <div className="space-y-2">
              <Label htmlFor="job-url">Application link</Label>
              <Input
                id="job-url"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                value={form.applyUrl}
                onChange={(e) => patch({ applyUrl: e.target.value })}
                onBlur={touch("applyUrl")}
                placeholder="https://example.com/careers"
                maxLength={500}
                aria-invalid={!!errors.applyUrl}
                aria-describedby={errors.applyUrl ? "job-url-err" : undefined}
              />
              <FieldError id="job-url-err" message={errors.applyUrl} />
            </div>
          )}
          {methods.email && (
            <div className="space-y-2">
              <Label htmlFor="job-email">Contact email</Label>
              <Input
                id="job-email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                value={form.contactEmail}
                onChange={(e) => patch({ contactEmail: e.target.value })}
                onBlur={touch("contactEmail")}
                placeholder="e.g. hr@yourcompany.com"
                maxLength={200}
                aria-invalid={!!errors.contactEmail}
                aria-describedby={errors.contactEmail ? "job-email-err" : undefined}
              />
              <FieldError id="job-email-err" message={errors.contactEmail} />
            </div>
          )}
          {methods.phone && (
            <div className="space-y-2">
              <Label htmlFor="job-phone">Contact phone</Label>
              <Input
                id="job-phone"
                type="tel"
                inputMode="tel"
                value={form.contactPhone}
                onChange={(e) => patch({ contactPhone: e.target.value })}
                onBlur={touch("contactPhone")}
                placeholder="e.g. +91 98765 43210"
                maxLength={20}
                aria-invalid={!!errors.contactPhone}
                aria-describedby={errors.contactPhone ? "job-phone-err" : undefined}
              />
              <FieldError id="job-phone-err" message={errors.contactPhone} />
            </div>
          )}
          {!methods.link && !methods.email && !methods.phone && (
            <p className="text-sm text-muted-foreground">Pick at least one so people know how to apply.</p>
          )}

          <div className="space-y-2">
            <Label htmlFor="job-deadline">Last date to apply (optional)</Label>
            <Input
              id="job-deadline"
              type="date"
              value={deadlineDate}
              onChange={(e) => patch({ deadlineLocal: e.target.value ? `${e.target.value}T23:59` : "" })}
              onBlur={touch("deadlineLocal")}
              aria-invalid={!!errors.deadlineLocal}
              aria-describedby={errors.deadlineLocal ? "job-deadline-err" : "job-deadline-help"}
            />
            {errors.deadlineLocal ? (
              <FieldError id="job-deadline-err" message={errors.deadlineLocal} />
            ) : (
              <p id="job-deadline-help" className="text-sm text-muted-foreground">
                The listing is marked closed after this day.
              </p>
            )}
          </div>
        </Section>

        <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-secondary/15 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <p className="text-sm leading-relaxed">
            {isEdit
              ? "After you save, your listing goes back to an admin for review before it is shown on the job board again."
              : "An admin reviews every listing before it appears on the job board. You can follow the status under My job posts."}
          </p>
        </div>
      </div>

      <div
        className="fixed inset-x-0 z-40 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur md:sticky md:bottom-0 md:inset-x-auto md:px-6"
        style={{ bottom: keyboardInset > 0 ? 0 : "calc(3.75rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex max-w-2xl gap-3">
          <Button type="button" variant="outline" className="press h-12 flex-1" onClick={handleCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" className="press h-12 flex-[2] gap-2" onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {submitting ? (isEdit ? "Saving" : "Submitting") : isEdit ? "Save and resubmit" : "Submit for review"}
          </Button>
        </div>
      </div>
      {confirmDialog}
    </>
  );
}
