import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, HandCoins, HardDrive, Loader2, Mail, Power, Save, Undo2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusChip } from "@/components/admin/kit/StatusChip";
import {
  adminDonationApi,
  adminSettingsApi,
  type DonationAdminConfigDto,
  type DonationConfigUpdateDto,
  type MaintenanceModeDto,
  type SmtpConfigDto,
  type StorageConfigDto,
} from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";

function Panel({
  value, icon: Icon, title, description, chip, children,
}: { value: string; icon: LucideIcon; title: string; description: string; chip?: ReactNode; children: ReactNode }) {
  return (
    <AccordionItem value={value} className="rounded-2xl border border-border bg-card px-4 shadow-sm sm:px-5">
      <AccordionTrigger className="min-h-14 py-3 hover:no-underline">
        <span className="flex min-w-0 items-center gap-3 text-left">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-base font-bold text-foreground">{title}</span>
            <span className="block text-sm font-normal text-muted-foreground">{description}</span>
          </span>
        </span>
        {chip && <span className="mr-2 hidden shrink-0 sm:block">{chip}</span>}
      </AccordionTrigger>
      <AccordionContent className="space-y-5 pb-5 pt-1">{children}</AccordionContent>
    </AccordionItem>
  );
}

function SaveBar({ dirty, saving, onSave, onReset, label }: { dirty: boolean; saving: boolean; onSave: () => void; onReset: () => void; label: string }) {
  return (
    <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center">
      <Button type="button" onClick={onSave} disabled={saving || !dirty} className="press min-h-12 sm:min-h-10">
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Save className="mr-2 h-4 w-4" aria-hidden />}
        {saving ? "Saving…" : label}
      </Button>
      {dirty && !saving && (
        <>
          <Button type="button" variant="ghost" onClick={onReset} className="press min-h-12 sm:min-h-10">
            <Undo2 className="mr-2 h-4 w-4" aria-hidden /> Discard changes
          </Button>
          <p role="status" className="text-sm text-muted-foreground">You have unsaved changes.</p>
        </>
      )}
    </div>
  );
}

function SecretInput({ id, value, onChange, placeholder, mono }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; mono?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="new-password" className={mono ? "pr-12 font-mono" : "pr-12"} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide value" : "Show value"}
        className="press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

const err = (m?: string) => (m ? <p role="alert" className="text-sm text-destructive">{m}</p> : null);

/* ---------------------------------- SMTP ---------------------------------- */
export function SmtpPanel({ initial }: { initial: SmtpConfigDto }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<SmtpConfigDto>(initial);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<SmtpConfigDto>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };

  const m = useMutation({
    mutationFn: (data: SmtpConfigDto) => adminSettingsApi.updateSmtp(data),
    onSuccess: () => { toast.success("Email (SMTP) settings saved"); setDirty(false); qc.invalidateQueries({ queryKey: ["admin", "settings"] }); },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const save = () => {
    const e: Record<string, string> = {};
    if (!form.host?.trim()) e.host = "Enter the mail server host.";
    else if (!/^[a-zA-Z0-9.-]+$/.test(form.host)) e.host = "Host can only contain letters, numbers, dots and dashes.";
    if (!form.port || form.port < 1 || form.port > 65535) e.port = "Port must be between 1 and 65535.";
    if (!form.fromEmail?.trim()) e.fromEmail = "Enter the sender email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.fromEmail)) e.fromEmail = "Enter a valid email address.";
    setErrors(e);
    if (Object.keys(e).length === 0) m.mutate(form);
  };

  return (
    <Panel value="smtp" icon={Mail} title="Email (SMTP)" description="Server used to send emails to members" chip={initial.configured ? <StatusChip label="Configured" tone="success" /> : <StatusChip label="Not configured" tone="warning" />}>
      <div className="space-y-2">
        <Label htmlFor="smtp-host">Mail server host</Label>
        <Input id="smtp-host" value={form.host ?? ""} onChange={(e) => set({ host: e.target.value })} placeholder="e.g. mail.example.org" aria-invalid={!!errors.host} />
        {err(errors.host)}
      </div>
      <div className="space-y-2">
        <Label htmlFor="smtp-port">Port</Label>
        <Input id="smtp-port" type="number" inputMode="numeric" value={Number.isNaN(form.port) ? "" : form.port ?? ""} onChange={(e) => set({ port: parseInt(e.target.value) })} placeholder="e.g. 587" aria-invalid={!!errors.port} />
        {err(errors.port)}
      </div>
      <div className="space-y-2">
        <Label htmlFor="smtp-username">Username (optional)</Label>
        <Input id="smtp-username" value={form.username ?? ""} onChange={(e) => set({ username: e.target.value })} autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="smtp-password">Password (optional)</Label>
        <SecretInput id="smtp-password" value={form.password ?? ""} onChange={(v) => set({ password: v })} placeholder="Leave blank to keep the saved password" />
        <p className="text-sm text-muted-foreground">Leave empty to keep the password already saved on the server.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="smtp-from-email">Sender email</Label>
        <Input id="smtp-from-email" type="email" value={form.fromEmail ?? ""} onChange={(e) => set({ fromEmail: e.target.value })} placeholder="e.g. noreply@example.org" aria-invalid={!!errors.fromEmail} />
        {err(errors.fromEmail)}
      </div>
      <div className="space-y-2">
        <Label htmlFor="smtp-from-name">Sender name (optional)</Label>
        <Input id="smtp-from-name" value={form.fromName ?? ""} onChange={(e) => set({ fromName: e.target.value })} />
      </div>
      <SaveBar dirty={dirty} saving={m.isPending} onSave={save} onReset={() => { setForm(initial); setDirty(false); setErrors({}); }} label="Save email settings" />
    </Panel>
  );
}

/* ------------------------------- Maintenance ------------------------------ */
export function MaintenancePanel({ initial }: { initial: MaintenanceModeDto }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<MaintenanceModeDto>(initial);
  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<MaintenanceModeDto>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };

  const m = useMutation({
    mutationFn: (data: MaintenanceModeDto) => adminSettingsApi.updateMaintenanceMode(data),
    onSuccess: () => { toast.success("Maintenance mode updated"); setDirty(false); qc.invalidateQueries({ queryKey: ["admin", "settings"] }); },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  return (
    <Panel value="maintenance" icon={Power} title="Maintenance mode" description="Temporarily pause the app for members" chip={<StatusChip label={initial.enabled ? "On" : "Off"} tone={initial.enabled ? "danger" : "success"} />}>
      <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-border p-3">
        <span>
          <span className="block font-medium">{form.enabled ? "Maintenance is on" : "Maintenance is off"}</span>
          <span className="block text-sm text-muted-foreground">{form.enabled ? "Members see the maintenance message instead of the app." : "The app is available to everyone."}</span>
        </span>
        <Switch checked={form.enabled} onCheckedChange={(c) => set({ enabled: c })} aria-label="Maintenance mode" />
      </label>
      {form.enabled && (
        <>
          <div className="space-y-2">
            <Label htmlFor="maintenance-message">Message for members</Label>
            <Textarea id="maintenance-message" value={form.message || ""} onChange={(e) => set({ message: e.target.value })} placeholder="e.g. We are upgrading the app and will be back soon." className="min-h-24" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="maintenance-end-time">Expected end time (optional)</Label>
            <Input id="maintenance-end-time" type="datetime-local" value={form.endTime ? form.endTime.slice(0, 16) : ""} onChange={(e) => set({ endTime: e.target.value ? new Date(e.target.value).toISOString() : null })} />
            <p className="text-sm text-muted-foreground">Leave empty to switch maintenance off manually.</p>
          </div>
        </>
      )}
      <SaveBar dirty={dirty} saving={m.isPending} onSave={() => m.mutate(form)} onReset={() => { setForm(initial); setDirty(false); }} label="Save maintenance settings" />
    </Panel>
  );
}

/* --------------------------------- Storage -------------------------------- */
export function StoragePanel({ initial }: { initial: StorageConfigDto }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<StorageConfigDto>(initial);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<StorageConfigDto>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };

  const m = useMutation({
    mutationFn: (data: Partial<StorageConfigDto>) => adminSettingsApi.updateStorageConfig(data),
    onSuccess: () => { toast.success("Storage settings updated"); setDirty(false); qc.invalidateQueries({ queryKey: ["admin", "settings"] }); },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const save = () => {
    const e: Record<string, string> = {};
    if (form.provider === "S3") {
      if (!form.s3Bucket?.trim()) e.s3Bucket = "Enter the S3 bucket name.";
      if (!form.s3Region?.trim()) e.s3Region = "Enter the S3 region.";
    }
    setErrors(e);
    if (Object.keys(e).length === 0) m.mutate(form);
  };

  return (
    <Panel value="storage" icon={HardDrive} title="File storage" description="Where uploaded photos and files are kept">
      <div className="space-y-2">
        <Label htmlFor="storage-provider">Storage provider</Label>
        <Select value={form.provider} onValueChange={(v) => set({ provider: v })}>
          <SelectTrigger id="storage-provider"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="LOCAL">Local storage</SelectItem>
            <SelectItem value="S3">Amazon S3</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {form.provider === "S3" && (
        <>
          <div className="space-y-2">
            <Label htmlFor="s3-bucket">S3 bucket</Label>
            <Input id="s3-bucket" value={form.s3Bucket ?? ""} onChange={(e) => set({ s3Bucket: e.target.value })} placeholder="e.g. samaj-uploads" aria-invalid={!!errors.s3Bucket} />
            {err(errors.s3Bucket)}
          </div>
          <div className="space-y-2">
            <Label htmlFor="s3-region">S3 region</Label>
            <Input id="s3-region" value={form.s3Region ?? ""} onChange={(e) => set({ s3Region: e.target.value })} placeholder="e.g. ap-south-1" aria-invalid={!!errors.s3Region} />
            {err(errors.s3Region)}
          </div>
          <div className="space-y-2">
            <Label htmlFor="s3-public-url">Public base URL (optional)</Label>
            <Input id="s3-public-url" inputMode="url" value={form.s3PublicBaseUrl ?? ""} onChange={(e) => set({ s3PublicBaseUrl: e.target.value })} placeholder="e.g. https://cdn.example.org" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s3-endpoint">Custom endpoint (optional)</Label>
            <Input id="s3-endpoint" inputMode="url" value={form.s3Endpoint ?? ""} onChange={(e) => set({ s3Endpoint: e.target.value })} placeholder="e.g. https://s3.example.org" />
            <p className="text-sm text-muted-foreground">Only for S3-compatible services.</p>
          </div>
        </>
      )}
      {form.provider === "LOCAL" && (
        <>
          <div className="space-y-2">
            <Label htmlFor="local-root">Storage folder on the server</Label>
            <Input id="local-root" value={form.localRoot ?? ""} onChange={(e) => set({ localRoot: e.target.value })} placeholder="e.g. /var/samaj/storage" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="local-public-url">Public base URL (optional)</Label>
            <Input id="local-public-url" inputMode="url" value={form.localPublicBaseUrl ?? ""} onChange={(e) => set({ localPublicBaseUrl: e.target.value })} placeholder="e.g. https://example.org/uploads" />
          </div>
        </>
      )}
      <SaveBar dirty={dirty} saving={m.isPending} onSave={save} onReset={() => { setForm(initial); setDirty(false); setErrors({}); }} label="Save storage settings" />
    </Panel>
  );
}

/* -------------------------------- Payments -------------------------------- */
type RzpForm = DonationConfigUpdateDto;

export function PaymentsPanel({ config }: { config: DonationAdminConfigDto }) {
  const qc = useQueryClient();
  const fromConfig = (): RzpForm => ({
    keyId: config.keyId, enabled: config.enabled, minAmountPaise: config.minAmountPaise, maxAmountPaise: config.maxAmountPaise,
  });
  const [form, setForm] = useState<RzpForm>(fromConfig);
  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<RzpForm>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };

  const m = useMutation({
    mutationFn: (data: DonationConfigUpdateDto) => adminDonationApi.updateConfig(data),
    onSuccess: () => { toast.success("Payment settings saved"); setDirty(false); qc.invalidateQueries({ queryKey: ["admin", "donation", "config"] }); },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const rupees = (paise?: number | null) => (paise != null ? paise / 100 : "");

  return (
    <Panel value="payments" icon={HandCoins} title="Online donations (Razorpay)" description="Keys and limits for online donations" chip={config.configured ? <StatusChip label="Configured" tone="success" /> : <StatusChip label="Not configured" tone="warning" />}>
      <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-border p-3">
        <span>
          <span className="block font-medium">{form.enabled ? "Donations are on" : "Donations are off"}</span>
          <span className="block text-sm text-muted-foreground">{form.enabled ? "Members can donate from the Donate page." : "The Donate page shows that donations are unavailable."}</span>
        </span>
        <Switch checked={form.enabled ?? false} onCheckedChange={(c) => set({ enabled: c })} aria-label="Online donations" />
      </label>
      <div className="space-y-2">
        <Label htmlFor="rzp-key-id">Razorpay key ID</Label>
        <Input id="rzp-key-id" value={form.keyId ?? ""} onChange={(e) => set({ keyId: e.target.value })} placeholder="e.g. rzp_live_xxxxxxxx" className="font-mono" autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="rzp-key-secret">Razorpay key secret (optional)</Label>
        <SecretInput id="rzp-key-secret" value={form.keySecret ?? ""} onChange={(v) => set({ keySecret: v })} placeholder="Leave blank to keep the saved secret" mono />
        <p className="text-sm text-muted-foreground">Leave empty to keep the secret already saved on the server.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="rzp-min">Minimum donation (₹)</Label>
        <Input id="rzp-min" type="number" inputMode="decimal" min={1} value={rupees(form.minAmountPaise)} onChange={(e) => { const r = parseFloat(e.target.value); set({ minAmountPaise: isNaN(r) ? 5000 : Math.round(r * 100) }); }} placeholder="e.g. 50" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="rzp-max">Maximum donation (₹)</Label>
        <Input id="rzp-max" type="number" inputMode="decimal" min={1} value={rupees(form.maxAmountPaise)} onChange={(e) => { const r = parseFloat(e.target.value); set({ maxAmountPaise: isNaN(r) ? 10000000 : Math.round(r * 100) }); }} placeholder="e.g. 100000" />
      </div>
      <SaveBar dirty={dirty} saving={m.isPending} onSave={() => m.mutate(form)} onReset={() => { setForm(fromConfig()); setDirty(false); }} label="Save payment settings" />
    </Panel>
  );
}
