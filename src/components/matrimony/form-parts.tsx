import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** A form section card with a tinted icon tile, matching the event and settings forms. */
export function FormSection({
  icon: Icon,
  title,
  subtitle,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rise-in rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function FieldHelp({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export interface ChipOption {
  value: string;
  label: string;
}

/**
 * Single-choice chips for up to ~6 options (a radiogroup). A value that is not in the list
 * (for example older free-text data) is shown as an extra selected chip so nothing is lost.
 */
export function ChoiceChips({
  id,
  labelledBy,
  value,
  options,
  onChange,
  allowClear,
  invalid,
  describedBy,
}: {
  id?: string;
  labelledBy: string;
  value: string;
  options: ChipOption[];
  onChange: (v: string) => void;
  /** Tapping the selected chip clears it (for optional fields). */
  allowClear?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const known = options.some((o) => o.value === value);
  const all = value && !known ? [...options, { value, label: value }] : options;
  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      tabIndex={-1}
      className="flex flex-wrap gap-2"
    >
      {all.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected && allowClear ? "" : o.value)}
            className={cn(
              "press inline-flex h-11 select-none items-center gap-1.5 rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground",
              invalid && !selected && "border-destructive/60"
            )}
          >
            {selected && <Check className="h-4 w-4" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Radio cards (icon + title + description) for 2-3 important choices. */
export function ChoiceCards({
  labelledBy,
  value,
  options,
  onChange,
}: {
  labelledBy: string;
  value: string;
  options: { value: string; label: string; hint?: string; icon: LucideIcon }[];
  onChange: (v: string) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {options.map((o) => {
        const selected = value === o.value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "press-sm flex min-h-[64px] select-none items-center gap-3 rounded-2xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-input bg-card"
            )}
          >
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                selected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block font-medium leading-tight">{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-sm leading-tight text-muted-foreground">{o.hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface StepInfo {
  id: number;
  title: string;
}

/** Sticky progress header: "Step x of N", the current title, a bar and tappable step pills. */
export function WizardProgress({
  steps,
  current,
  maxReached,
  onGo,
  subtitle,
}: {
  steps: StepInfo[];
  current: number;
  maxReached: number;
  onGo: (step: number) => void;
  subtitle?: string;
}) {
  const total = steps.length;
  const active = steps.find((s) => s.id === current);
  return (
    <div className="sticky top-0 z-30 -mx-4 border-b border-border/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:-mx-6 md:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-base font-semibold">{active?.title}</p>
        <p className="shrink-0 text-sm text-muted-foreground" aria-live="polite">
          Step {current} of {total}
          {subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-label="Profile steps"
      >
        <div
          className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${current / total})` }}
        />
      </div>
      <ol className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {steps.map((s) => {
          const done = s.id < current || s.id <= maxReached;
          const isCurrent = s.id === current;
          const reachable = done || isCurrent;
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                disabled={!reachable}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => !isCurrent && onGo(s.id)}
                className={cn(
                  "press inline-flex h-11 select-none items-center gap-2 rounded-full border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                  isCurrent
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                    isCurrent ? "bg-primary-foreground/20" : done ? "bg-primary/15" : "bg-muted"
                  )}
                >
                  {done && !isCurrent ? <Check className="h-3 w-3" aria-hidden /> : s.id}
                </span>
                {s.title}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Fixed action bar that sits above the matrimony bottom navigation, the safe area and the keyboard. */
export function StickyBar({ children, keyboardInset }: { children: ReactNode; keyboardInset: number }) {
  return (
    <div
      className="fixed inset-x-0 z-40 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur md:sticky md:bottom-0 md:inset-x-auto md:px-6"
      style={{ bottom: keyboardInset > 0 ? 0 : "calc(4.5rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="mx-auto flex max-w-2xl gap-3">{children}</div>
    </div>
  );
}

export function digitsOnly(v: string): string {
  return v.replace(/[^0-9]/g, "");
}

export function WizardSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading profile">
      <div className="space-y-3">
        <div className="flex justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
        <div className="flex gap-2 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-11 w-28 shrink-0 rounded-full" />
          ))}
        </div>
      </div>
      <div className="space-y-5 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyProfilesSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading your profiles">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <div className="flex items-center gap-3">
            <Skeleton className="h-14 w-14 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading settings">
      {[3, 2].map((rows, g) => (
        <div key={g} className="space-y-2">
          <Skeleton className="ml-1 h-5 w-40" />
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40 max-w-full" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-6 w-11 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
