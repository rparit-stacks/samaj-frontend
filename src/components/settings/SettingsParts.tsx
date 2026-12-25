import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronRight, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { authApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

export function SettingsSection({
  id, title, description, children, danger,
}: { id?: string; title: string; description?: string; children: ReactNode; danger?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id ?? title}-h`} className="space-y-2 scroll-mt-20">
      <div className="px-1">
        <h2 id={`${id ?? title}-h`} className={cn("text-base font-semibold", danger && "text-destructive")}>
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div
        className={cn(
          "rounded-2xl border bg-card shadow-card overflow-hidden divide-y divide-border/60",
          danger ? "border-destructive/30" : "border-border/70"
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function IconTile({ icon: Icon, tone = "bg-primary/10 text-primary" }: { icon: LucideIcon; tone?: string }) {
  return (
    <span className={cn("h-10 w-10 shrink-0 rounded-xl flex items-center justify-center", tone)}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

export function SwitchRow({
  icon, label, hint, checked, onChange, pending, disabled,
}: {
  icon?: LucideIcon; label: string; hint?: string; checked: boolean;
  onChange: (v: boolean) => void; pending?: boolean; disabled?: boolean;
}) {
  const id = `sw-${label.replace(/\W+/g, "-").toLowerCase()}-${hint?.length ?? 0}`;
  return (
    <div className="flex items-center gap-3 px-4 py-3 min-h-[64px]">
      {icon && <IconTile icon={icon} />}
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="text-base font-medium leading-tight">{label}</Label>
        {hint && <p className="text-sm text-muted-foreground leading-tight mt-0.5">{hint}</p>}
      </div>
      {pending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />}
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-busy={pending} />
    </div>
  );
}

export function LinkRow({
  icon, label, hint, to, href, onClick, tone,
}: { icon: LucideIcon; label: string; hint?: string; to?: string; href?: string; onClick?: () => void; tone?: string }) {
  const cls =
    "press tap-target flex w-full items-center gap-3 px-4 py-3 min-h-[60px] text-left active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  const inner = (
    <>
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-tight">{label}</span>
        {hint && <span className="block text-sm text-muted-foreground leading-tight mt-0.5">{hint}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (href) return <a href={href} className={cls}>{inner}</a>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export function SettingsRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3 min-h-[64px]">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="h-6 w-11 rounded-full" />
        </div>
      ))}
    </>
  );
}

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { toast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  const errors = {
    current: !current ? "Enter your current password." : "",
    next: !next ? "Enter a new password." : next.length < 8 ? "Use at least 8 characters." : next === current ? "Choose a password different from your current one." : "",
    confirm: confirm !== next ? "Passwords do not match." : "",
  };
  const hasError = !!(errors.current || errors.next || errors.confirm);

  const reset = () => { setCurrent(""); setNext(""); setConfirm(""); setTouched(false); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (hasError) return;
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword: current, newPassword: next });
      toast({ title: "Password updated", description: "Your password has been changed." });
      onOpenChange(false);
      reset();
    } catch (err) {
      toast({ title: "Could not change password", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, err: string, ac: string, helper?: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id} type="password" autoComplete={ac} value={value} disabled={saving}
        onChange={(e) => set(e.target.value)}
        aria-invalid={touched && !!err} aria-describedby={`${id}-msg`}
      />
      {touched && err ? (
        <p id={`${id}-msg`} role="alert" className="text-sm text-destructive">{err}</p>
      ) : helper ? (
        <p id={`${id}-msg`} className="text-sm text-muted-foreground">{helper}</p>
      ) : null}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!saving) { onOpenChange(o); if (!o) reset(); } }}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
            <DialogDescription>Enter your current password, then choose a new one.</DialogDescription>
          </DialogHeader>
          {field("current-password", "Current password", current, setCurrent, errors.current, "current-password")}
          {field("new-password", "New password", next, setNext, errors.next, "new-password", "At least 8 characters.")}
          {field("confirm-password", "Confirm new password", confirm, setConfirm, errors.confirm, "new-password")}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { onOpenChange(false); reset(); }} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              {saving ? "Updating" : "Update password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteAccountDialog({
  open, onOpenChange, onConfirm, deleting,
}: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => void; deleting: boolean }) {
  const [text, setText] = useState("");
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!deleting) { onOpenChange(o); if (!o) setText(""); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone. Your account will be permanently deleted and your personal data removed or
            anonymised from our servers within 30 days, as described in our Privacy Policy. Shared community posts may
            be anonymised rather than removed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
          <Input
            id="delete-confirm" value={text} disabled={deleting} autoComplete="off" autoCapitalize="characters"
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={deleting || text.trim().toUpperCase() !== "DELETE"}
            onClick={onConfirm}
          >
            {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
            Delete my account
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
