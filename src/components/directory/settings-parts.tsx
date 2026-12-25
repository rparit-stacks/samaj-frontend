import type React from "react";
import { ArrowDown, ArrowUp, Link as LinkIcon, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface ActionRow {
  type: string;
  label: string;
  value: string;
}

export const ACTION_TYPES = [
  { value: "CALL", label: "Call", icon: Phone },
  { value: "WHATSAPP", label: "WhatsApp", icon: MessageCircle },
  { value: "EMAIL", label: "Email", icon: Mail },
  { value: "LINK", label: "Link", icon: LinkIcon },
] as const;

export function getPlaceholder(type: string): string {
  switch (type) {
    case "CALL": return "e.g. +91 9876543210";
    case "WHATSAPP": return "e.g. 9876543210";
    case "EMAIL": return "e.g. name@example.com";
    default: return "e.g. https://example.com";
  }
}

export function getDefaultLabel(type: string): string {
  switch (type) {
    case "CALL": return "Call";
    case "WHATSAPP": return "WhatsApp";
    case "EMAIL": return "Email";
    default: return "Website";
  }
}

function valueLabel(type: string): string {
  switch (type) {
    case "CALL": return "Phone number";
    case "WHATSAPP": return "WhatsApp number";
    case "EMAIL": return "Email address";
    default: return "Link";
  }
}

/** True when the row's value makes sense for its type. Blank is treated as "not filled in yet". */
export function validateAction(a: ActionRow): boolean {
  const v = a.value.trim();
  if (!v) return true;
  switch (a.type) {
    case "CALL":
    case "WHATSAPP": {
      const digits = v.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }
    case "EMAIL":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    default:
      return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#][^\s]*)?$/i.test(v);
  }
}

export function validationMessage(type: string): string {
  switch (type) {
    case "CALL":
    case "WHATSAPP":
      return "Enter a valid phone number (10–15 digits).";
    case "EMAIL":
      return "Enter a valid email address.";
    default:
      return "Enter a valid URL, e.g. https://example.com";
  }
}

export function ActionEditorRow({
  index,
  total,
  action,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  action: ActionRow;
  onChange: (field: keyof ActionRow, value: string) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const valid = validateAction(action);
  const Current = ACTION_TYPES.find((t) => t.value === action.type)?.icon ?? LinkIcon;
  const iconBtn =
    "press flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="rise-in rounded-2xl border border-border bg-muted/30 p-3">
      <div className="flex items-center gap-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Current className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">Button {index + 1}</p>
        <button type="button" aria-label={`Move button ${index + 1} up`} className={iconBtn} disabled={index === 0} onClick={() => onMove(index - 1)}>
          <ArrowUp className="h-4 w-4" />
        </button>
        <button type="button" aria-label={`Move button ${index + 1} down`} className={iconBtn} disabled={index === total - 1} onClick={() => onMove(index + 1)}>
          <ArrowDown className="h-4 w-4" />
        </button>
        <button type="button" aria-label={`Remove button ${index + 1}`} className={cn(iconBtn, "text-destructive")} onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-5">
        <div className="space-y-2">
          <Label id={`type-label-${index}`}>Type</Label>
          <div role="radiogroup" aria-labelledby={`type-label-${index}`} className="grid grid-cols-4 gap-2">
            {ACTION_TYPES.map((t) => {
              const active = action.type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange("type", t.value)}
                  className={cn(
                    "press flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground",
                  )}
                >
                  <t.icon className="h-5 w-5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`value-${index}`}>{valueLabel(action.type)}</Label>
          <Input
            id={`value-${index}`}
            value={action.value}
            onChange={(e) => onChange("value", e.target.value)}
            placeholder={getPlaceholder(action.type)}
            inputMode={action.type === "CALL" || action.type === "WHATSAPP" ? "tel" : action.type === "EMAIL" ? "email" : "url"}
            autoCapitalize="none"
            autoCorrect="off"
            aria-invalid={!valid}
            aria-describedby={!valid ? `value-err-${index}` : undefined}
          />
          {!valid && (
            <p id={`value-err-${index}`} role="alert" className="text-sm text-destructive">
              {validationMessage(action.type)}
            </p>
          )}
        </div>

        {(
          <div className="space-y-2">
            <Label htmlFor={`label-${index}`}>Button label (optional)</Label>
            <Input
              id={`label-${index}`}
              value={action.label}
              onChange={(e) => onChange("label", e.target.value)}
              placeholder={`e.g. ${getDefaultLabel(action.type)}`}
              maxLength={40}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6" role="status" aria-label="Loading settings">
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
          <Skeleton className="h-6 w-11 rounded-full" />
        </div>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

export function SectionCard({
  title,
  description,
  icon: Icon,
  tone = "bg-primary/10 text-primary",
  action,
  children,
  style,
}: {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <section className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={style}>
      <div className="mb-4 flex items-start gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-tight">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
