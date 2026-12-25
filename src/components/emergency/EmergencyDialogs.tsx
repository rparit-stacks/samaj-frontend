import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Loader2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { emergencyApi, type EmergencyItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { STATUS_CONFIG, TYPE_LABELS, locationString } from "./emergency-utils";

/* ---------------------------------------------------------------- Edit */

export interface EditValues {
  title: string;
  description: string;
  area: string;
  city: string;
  state: string;
  country: string;
  landmark: string;
  contactPhone: string;
  contactWhatsapp: string;
  contactEmail: string;
}

export function EditEmergencyDialog({
  item,
  saving,
  onClose,
  onSave,
}: {
  item: EmergencyItem | null;
  saving: boolean;
  onClose: () => void;
  onSave: (id: number, v: EditValues) => void;
}) {
  const [f, setF] = useState<EditValues | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    setTouched(false);
    setF(
      item
        ? {
            title: item.title,
            description: item.description,
            area: item.area ?? "",
            city: item.city ?? "",
            state: item.state ?? "",
            country: item.country ?? "",
            landmark: item.landmark ?? "",
            contactPhone: item.contactPreferences.phone ?? "",
            contactWhatsapp: item.contactPreferences.whatsapp ?? "",
            contactEmail: item.contactPreferences.email ?? "",
          }
        : null,
    );
  }, [item]);

  const set = (k: keyof EditValues) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => (p ? { ...p, [k]: ev.target.value } : p));

  const titleErr = touched && !f?.title.trim() ? "Add a short title." : null;
  const descErr = touched && !f?.description.trim() ? "Describe what is needed." : null;

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit emergency</DialogTitle>
          <DialogDescription>Update the details of your request.</DialogDescription>
        </DialogHeader>
        {f && (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="ee-title">Title</Label>
              <Input id="ee-title" value={f.title} onChange={set("title")} aria-invalid={!!titleErr} />
              {titleErr && <p role="alert" className="text-sm text-destructive">{titleErr}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ee-desc">Details</Label>
              <Textarea id="ee-desc" rows={4} value={f.description} onChange={set("description")} aria-invalid={!!descErr} />
              {descErr && <p role="alert" className="text-sm text-destructive">{descErr}</p>}
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {(
                [
                  ["area", "Area (optional)"],
                  ["city", "City"],
                  ["state", "State"],
                  ["country", "Country"],
                ] as const
              ).map(([k, label]) => (
                <div key={k} className="space-y-2">
                  <Label htmlFor={`ee-${k}`}>{label}</Label>
                  <Input id={`ee-${k}`} value={f[k]} onChange={set(k)} />
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ee-landmark">Landmark (optional)</Label>
              <Input id="ee-landmark" value={f.landmark} onChange={set("landmark")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ee-phone">Call number (optional)</Label>
              <Input id="ee-phone" type="tel" inputMode="tel" value={f.contactPhone} onChange={set("contactPhone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ee-wa">WhatsApp number (optional)</Label>
              <Input id="ee-wa" type="tel" inputMode="tel" value={f.contactWhatsapp} onChange={set("contactWhatsapp")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ee-mail">Email (optional)</Label>
              <Input id="ee-mail" type="email" value={f.contactEmail} onChange={set("contactEmail")} />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            disabled={saving || !f}
            onClick={() => {
              if (!item || !f) return;
              if (!f.title.trim() || !f.description.trim()) {
                setTouched(true);
                return;
              }
              onSave(item.id, f);
            }}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {saving ? "Saving" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------- Resolve */

export interface ResolveValues {
  external: boolean;
  helperUserId: string;
  note: string;
}

export function ResolveEmergencyDialog({
  item,
  saving,
  onClose,
  onResolve,
}: {
  item: EmergencyItem | null;
  saving: boolean;
  onClose: () => void;
  onResolve: (id: number, v: ResolveValues) => void;
}) {
  const [external, setExternal] = useState(false);
  const [helperUserId, setHelperUserId] = useState("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (item) {
      setExternal(false);
      setHelperUserId("");
      setNote("");
      setTouched(false);
    }
  }, [item]);

  const idErr = touched && !external && !helperUserId.trim() ? "Enter the helper's user ID, or choose Someone outside the app." : null;

  const options = [
    { value: false, label: "App member", hint: "Helper is on Samaj", icon: UserCheck },
    { value: true, label: "Outside the app", hint: "Someone else helped", icon: ExternalLink },
  ];

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as resolved</DialogTitle>
          <DialogDescription>Who helped with this request? It will move out of the active list.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div role="radiogroup" aria-label="Who helped" className="grid grid-cols-2 gap-3">
            {options.map((o) => {
              const on = external === o.value;
              return (
                <button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setExternal(o.value)}
                  className={cn(
                    "press flex min-h-[72px] flex-col items-start gap-1 rounded-xl border-2 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-primary bg-primary/5" : "border-border bg-card",
                  )}
                >
                  <o.icon className={cn("h-5 w-5", on ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span className="text-sm font-semibold text-foreground">{o.label}</span>
                  <span className="text-xs text-muted-foreground">{o.hint}</span>
                </button>
              );
            })}
          </div>

          {!external && (
            <div className="space-y-2">
              <Label htmlFor="rs-id">Helper user ID</Label>
              <Input
                id="rs-id"
                className="font-mono"
                placeholder="Paste the helper's user ID"
                value={helperUserId}
                onChange={(ev) => setHelperUserId(ev.target.value)}
                aria-invalid={!!idErr}
              />
              {idErr && <p role="alert" className="text-sm text-destructive">{idErr}</p>}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="rs-note">Note (optional)</Label>
            <Textarea id="rs-note" rows={2} value={note} onChange={(ev) => setNote(ev.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            className="bg-success text-success-foreground hover:bg-success/90"
            disabled={saving}
            onClick={() => {
              if (!item) return;
              if (!external && !helperUserId.trim()) {
                setTouched(true);
                return;
              }
              onResolve(item.id, { external, helperUserId, note });
            }}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
            {saving ? "Saving" : "Mark resolved"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------- Helpers */

export function HelpersDialog({ item, onClose }: { item: EmergencyItem | null; onClose: () => void }) {
  const q = useQuery({
    queryKey: ["emergencies", "helpers", item?.id],
    queryFn: () => emergencyApi.getHelpers(item!.id),
    enabled: !!item,
  });
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmed helpers</DialogTitle>
          <DialogDescription>{item?.title}</DialogDescription>
        </DialogHeader>
        {q.isLoading ? (
          <div className="space-y-3" role="status" aria-label="Loading helpers">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : q.isError ? (
          <ErrorState compact error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : (q.data ?? []).length === 0 ? (
          <p className="rounded-xl bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">
            No one has confirmed help yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {q.data!.map((h) => (
              <li key={`${h.emergencyId}-${h.helperUserId}-${h.helpedAt}`} className="rounded-xl border border-border bg-card px-4 py-3">
                <div className="break-all font-mono text-xs text-foreground">{h.helperUserId}</div>
                <div className="mt-1 text-xs text-muted-foreground">{new Date(h.helpedAt).toLocaleString()}</div>
                {h.note && <div className="mt-1 text-sm text-foreground">{h.note}</div>}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------- Detail (deep link ?emergencyId=) */

export function EmergencyDetailDialog({
  id,
  onClose,
}: {
  id: number | null;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ["emergencies", "detail", id],
    queryFn: () => emergencyApi.getById(id!),
    enabled: id !== null,
  });
  const e = q.data;
  const cfg = e ? STATUS_CONFIG[e.status] : null;
  const loc = e ? locationString(e) : null;
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{e?.title ?? "Emergency details"}</DialogTitle>
          <DialogDescription>Shared emergency request</DialogDescription>
        </DialogHeader>
        {q.isLoading ? (
          <div className="space-y-3" role="status" aria-label="Loading emergency">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-20" />
          </div>
        ) : q.isError ? (
          <ErrorState compact error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : e ? (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium">
                {TYPE_LABELS[e.type] ?? e.type}
              </span>
              {cfg && (
                <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold", cfg.chip)}>
                  <span className={cn("h-2 w-2 rounded-full", cfg.dot)} aria-hidden />
                  {cfg.label}
                </span>
              )}
            </div>
            <p className="whitespace-pre-wrap leading-relaxed text-foreground">{e.description}</p>
            {loc && <p className="text-muted-foreground">{loc}</p>}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
