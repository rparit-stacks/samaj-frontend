import type { CSSProperties, Dispatch, SetStateAction } from "react";
import { Link } from "react-router-dom";
import { Check, GraduationCap, Heart, Loader2, Ruler, Send, ShieldCheck, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { MatrimonyProfileCard } from "@/lib/api";

export type GenderFilterUi = "all" | "male" | "female";

export type AppliedFilters = {
  gender: GenderFilterUi;
  city: string;
  ageRange: [number, number];
  profession: string;
};

export const AGE_MIN = 18;
export const AGE_MAX = 55;

/** Same defaults the search has always used. */
export const defaultFilters: AppliedFilters = {
  gender: "all",
  city: "",
  ageRange: [21, 40],
  profession: "",
};

export function formatHeightCm(cm: number | null): string | null {
  if (cm == null || cm <= 0) return null;
  const totalIn = Math.round(cm / 2.54);
  return `${Math.floor(totalIn / 12)}'${totalIn % 12}"`;
}

export function getInitials(name: string): string {
  return name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "M";
}

const stagger = (i: number) => ({ "--i": Math.min(i, 8) }) as CSSProperties;

/* ------------------------------------------------------------------ */
/* Profile card                                                        */
/* ------------------------------------------------------------------ */

interface BrowseProfileCardProps {
  profile: MatrimonyProfileCard;
  index?: number;
  /** An interest to this profile is already pending or accepted. */
  interestSent: boolean;
  canSendInterest: boolean;
  onSendInterest: (p: MatrimonyProfileCard) => void;
  onToggleFavorite: (p: MatrimonyProfileCard) => void;
}

export function BrowseProfileCard({
  profile,
  index = 0,
  interestSent,
  canSendInterest,
  onSendInterest,
  onToggleFavorite,
}: BrowseProfileCardProps) {
  const name = profile.displayName?.trim() || "Member";
  const height = formatHeightCm(profile.heightCm);
  const subtitle = [profile.profession, profile.city].filter(Boolean).join(" · ");
  const favorited = !!profile.favorited;

  return (
    <article
      className="rise-in flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      style={stagger(index)}
    >
      <div className="relative">
        <Link
          to={`/matrimony/${profile.id}`}
          className="press-sm block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label={`View profile of ${name}`}
        >
          <div className="relative aspect-[4/5] w-full bg-muted">
            {profile.primaryPhotoUrl ? (
              <img
                src={profile.primaryPhotoUrl}
                alt={name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-primary/5 to-primary/15 text-primary/70">
                <UserRound className="h-12 w-12" strokeWidth={1.5} aria-hidden />
                <span className="text-lg font-semibold tracking-wide">{getInitials(name)}</span>
              </div>
            )}
          </div>
        </Link>

        {profile.verified && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-success-foreground shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Verified
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleFavorite(profile)}
          aria-pressed={favorited}
          aria-label={favorited ? `Remove ${name} from shortlist` : `Add ${name} to shortlist`}
          className="press absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-background/90 shadow-sm ring-1 ring-border">
            <Heart
              className={cn("h-[18px] w-[18px] transition-colors", favorited ? "fill-primary text-primary" : "text-muted-foreground")}
              aria-hidden
            />
          </span>
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link
          to={`/matrimony/${profile.id}`}
          className="min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <h3 className="truncate text-[15px] font-semibold leading-tight">
            {name}
            {profile.age > 0 && <span className="font-medium text-muted-foreground">, {profile.age}</span>}
          </h3>
          {subtitle && <p className="mt-1 truncate text-sm text-muted-foreground">{subtitle}</p>}
        </Link>

        {(height || profile.education) && (
          <div className="flex flex-wrap gap-1.5">
            {height && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
                <Ruler className="h-3 w-3" aria-hidden />
                {height}
              </span>
            )}
            {profile.education && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
                <GraduationCap className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{profile.education}</span>
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-1">
          {interestSent ? (
            <Button variant="secondary" className="min-h-11 w-full gap-1.5 text-sm" disabled>
              <Check className="h-4 w-4" aria-hidden />
              Interest sent
            </Button>
          ) : (
            <Button
              className="press min-h-11 w-full gap-1.5 text-sm"
              disabled={!canSendInterest}
              onClick={() => onSendInterest(profile)}
            >
              <Send className="h-4 w-4" aria-hidden />
              Send interest
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Same footprint as BrowseProfileCard so nothing jumps when data arrives. */
export function BrowseSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={GRID_CLASS} role="status" aria-label="Loading profiles">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Skeleton className="aspect-[4/5] w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
            <div className="flex gap-1.5 pt-1">
              <Skeleton className="h-6 w-14 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-2 h-11 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const GRID_CLASS = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4";

/* ------------------------------------------------------------------ */
/* Filter sheet                                                        */
/* ------------------------------------------------------------------ */

interface BrowseFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: AppliedFilters;
  setDraft: Dispatch<SetStateAction<AppliedFilters>>;
  onApply: () => void;
  onReset: () => void;
}

const LOOKING_FOR = [
  { id: "all", label: "Everyone" },
  { id: "female", label: "Bride" },
  { id: "male", label: "Groom" },
] as const;

export function BrowseFilterSheet({ open, onOpenChange, draft, setDraft, onApply, onReset }: BrowseFilterSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[92dvh] overflow-y-auto rounded-t-3xl px-5 pb-safe-bottom pt-6"
      >
        <div className="mx-auto w-full max-w-lg">
          <SheetHeader className="text-left">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow the profiles you see.</SheetDescription>
          </SheetHeader>

          <div className="mt-5 space-y-5">
            <div className="space-y-2">
              <Label id="bf-looking">Looking for</Label>
              <div role="radiogroup" aria-labelledby="bf-looking" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                {LOOKING_FOR.map((o) => {
                  const selected = draft.gender === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDraft((d) => ({ ...d, gender: o.id }))}
                      className={cn(
                        "press min-h-11 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80 active:bg-card/70",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="bf-age">Age</Label>
                <span className="text-sm font-semibold text-primary">
                  {draft.ageRange[0]} – {draft.ageRange[1]} yrs
                </span>
              </div>
              <Slider
                id="bf-age"
                value={draft.ageRange}
                onValueChange={(v) => setDraft((d) => ({ ...d, ageRange: [v[0], v[1]] as [number, number] }))}
                min={AGE_MIN}
                max={AGE_MAX}
                step={1}
                minStepsBetweenThumbs={1}
                aria-label="Age range"
                className="py-2"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bf-city">City</Label>
              <Input
                id="bf-city"
                placeholder="e.g. Jaipur"
                value={draft.city}
                onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value }))}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bf-profession">Profession</Label>
              <Input
                id="bf-profession"
                placeholder="e.g. Engineer"
                value={draft.profession}
                onChange={(e) => setDraft((d) => ({ ...d, profession: e.target.value }))}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 pb-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="press min-h-12" onClick={onReset}>
              Reset
            </Button>
            <Button type="button" className="press min-h-12" onClick={onApply}>
              Show profiles
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Active filter chips                                                 */
/* ------------------------------------------------------------------ */

export interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilterChips({ chips, onClearAll }: { chips: FilterChip[]; onClearAll?: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:-mx-6 md:px-6" role="group" aria-label="Active filters">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.onRemove}
          aria-label={`Remove filter ${c.label}`}
          className="press inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 pl-3.5 pr-2.5 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {c.label}
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      ))}
      {onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className="press inline-flex min-h-[40px] shrink-0 items-center rounded-full px-3 text-sm font-semibold text-foreground underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

export function LoadMoreRow({ loading }: { loading: boolean }) {
  return (
    <div className="flex h-16 items-center justify-center" role="status" aria-live="polite">
      {loading && <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading more profiles" />}
    </div>
  );
}
