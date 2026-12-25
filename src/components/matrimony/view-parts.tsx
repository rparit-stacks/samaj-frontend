import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  Flag,
  Heart,
  ImageOff,
  Loader2,
  type LucideIcon,
  MessageCircle,
  MoreVertical,
  Share2,
  ShieldOff,
  Star,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initialsOf } from "@/components/feeds/utils";
import { matrimonyApi, type MatrimonyInterestStatus, type MatrimonyProfileDetail } from "@/lib/api";
import { cn } from "@/lib/utils";

/* ─── formatting helpers (values come from the API; nothing is invented) ─── */

export function formatHeightCm(cm: number | null | undefined): string {
  if (cm == null || cm <= 0) return "";
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${ft}'${inch}" (${cm} cm)`;
}

export function formatLastActive(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} hr ago`;
  return d.toLocaleDateString();
}

export function partnerAgeLine(p: MatrimonyProfileDetail["partnerPreferences"]): string {
  const { ageMin, ageMax } = p;
  if (ageMin != null && ageMax != null) return `${ageMin} to ${ageMax} years`;
  if (ageMin != null) return `${ageMin}+ years`;
  if (ageMax != null) return `Up to ${ageMax} years`;
  return "";
}

export function partnerHeightLine(p: MatrimonyProfileDetail["partnerPreferences"]): string {
  const { heightMinCm, heightMaxCm } = p;
  if (heightMinCm != null && heightMaxCm != null)
    return `${formatHeightCm(heightMinCm)} to ${formatHeightCm(heightMaxCm)}`;
  return "";
}

export function humanize(v: string | null | undefined): string {
  if (!v) return "";
  const s = v.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ─── detail cards ─── */

export interface DetailItem {
  label: string;
  value: ReactNode;
  /** Render the value on its own full-width line (long text). */
  wide?: boolean;
}

const isEmptyValue = (v: ReactNode) => v == null || v === false || (typeof v === "string" && v.trim() === "");

export function DetailCard({
  icon: Icon,
  title,
  items,
  children,
  index = 0,
}: {
  icon: LucideIcon;
  title: string;
  items?: DetailItem[];
  children?: ReactNode;
  index?: number;
}) {
  const rows = (items ?? []).filter((i) => !isEmptyValue(i.value));
  if (rows.length === 0 && !children) return null;
  return (
    <section
      className="rise-in rounded-2xl border border-border/60 bg-card p-4 shadow-card"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      aria-label={title}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      {rows.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {rows.map((r) => (
            <div key={r.label} className={cn("min-w-0", r.wide && "col-span-2")}>
              <dt className="text-xs text-muted-foreground">{r.label}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm font-medium text-foreground">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
}

/* ─── photo hero ─── */

export function ProfileHero({
  name,
  photos,
  photosLimited,
  onOpen,
}: {
  name: string;
  photos: string[];
  photosLimited: boolean;
  onOpen: (index: number) => void;
}) {
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 to-secondary/15 text-center md:aspect-[4/3]">
        <Avatar className="h-24 w-24">
          <AvatarFallback className="bg-primary/10 text-3xl font-semibold text-primary">{initialsOf(name)}</AvatarFallback>
        </Avatar>
        <p className="flex items-center gap-2 px-6 text-sm text-muted-foreground">
          <ImageOff className="h-4 w-4 shrink-0" aria-hidden />
          {photosLimited ? "Photos are shared after this member accepts your interest." : "No photos added yet."}
        </p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-muted shadow-card">
      <div
        ref={scroller}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== active) setActive(i);
        }}
      >
        {photos.map((url, i) => (
          <button
            key={`${url}-${i}`}
            type="button"
            onClick={() => onOpen(i)}
            className="relative aspect-[4/5] w-full shrink-0 snap-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:aspect-[4/3]"
            aria-label={`Open photo ${i + 1} of ${photos.length} of ${name}`}
          >
            <img
              src={url}
              alt={`${name}, photo ${i + 1}`}
              className="h-full w-full object-cover"
              loading={i === 0 ? "eager" : "lazy"}
              draggable={false}
            />
          </button>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
      {photos.length > 1 && (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white" aria-live="polite">
            {active + 1} / {photos.length}
          </span>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden>
            {photos.map((_, i) => (
              <span key={i} className={cn("h-1.5 rounded-full bg-white transition-all", i === active ? "w-5" : "w-1.5 opacity-60")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── skeleton that mirrors the loaded profile ─── */

export function ProfileViewSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="aspect-[4/5] w-full rounded-3xl md:aspect-[4/3]" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-4 rounded-2xl border border-border/60 bg-card p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((j) => (
              <div key={j} className="space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── unavailable / blocked / private panel ─── */

export function ProfileUnavailable({
  kind,
  onBack,
}: {
  kind: "private" | "notFound" | "blocked";
  onBack: () => void;
}) {
  const copy = {
    private: {
      title: "This profile is private",
      body: "The member has limited who can see it, or your account cannot view it right now.",
    },
    notFound: {
      title: "Profile not found",
      body: "It may have been removed or paused, or the link is no longer valid.",
    },
    blocked: {
      title: "Profile unavailable",
      body: "You can no longer view this profile.",
    },
  }[kind];
  return (
    <div className="rise-in flex flex-col items-center gap-3 rounded-3xl border border-border/60 bg-card px-6 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ShieldOff className="h-7 w-7" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold">{copy.title}</h2>
      <p className="max-w-xs text-sm text-muted-foreground">{copy.body}</p>
      <Button onClick={onBack} variant="outline" className="press mt-2 min-h-[44px] px-6">
        Back to profiles
      </Button>
    </div>
  );
}

/* ─── "More profiles" strip ─── */

export function MoreProfiles({
  currentId,
  layout,
  enabled = true,
}: {
  currentId: string;
  layout: "strip" | "list";
  enabled?: boolean;
}) {
  const q = useQuery({
    queryKey: ["matrimony-more-profiles", currentId],
    queryFn: () => matrimonyApi.searchProfiles({ page: 0, size: 8, minAge: 21, maxAge: 40 }),
    enabled,
  });
  const items = (q.data?.content ?? []).filter((p) => p.id !== currentId).slice(0, 6);

  return (
    <section aria-label="More profiles" className="space-y-3">
      <div>
        <h2 className="text-base font-semibold">More profiles</h2>
        <p className="text-xs text-muted-foreground">Tap a profile to view details</p>
      </div>

      {q.isLoading && (
        <div className={layout === "strip" ? "flex gap-3 overflow-hidden" : "space-y-2"}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className={layout === "strip" ? "h-44 w-36 shrink-0 rounded-2xl" : "h-[74px] w-full rounded-2xl"} />
          ))}
        </div>
      )}

      {q.isError && <ErrorState compact error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />}

      {!q.isLoading && !q.isError && items.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground">
          No other profiles to show right now.
        </p>
      )}

      {items.length > 0 && (
        <ul
          className={cn(
            layout === "strip"
              ? "-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              : "space-y-2",
          )}
        >
          {items.map((p) => (
            <li key={p.id} className={cn(layout === "strip" && "w-36 shrink-0 snap-start")}>
              <Link
                to={`/matrimony/${p.id}`}
                className={cn(
                  "press-sm block overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  layout === "list" && "flex items-center gap-3 p-3",
                )}
              >
                {layout === "strip" ? (
                  <div className="aspect-[4/5] w-full bg-muted">
                    {p.primaryPhotoUrl ? (
                      <img src={p.primaryPhotoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-primary/10 text-xl font-semibold text-primary">
                        {initialsOf(p.displayName)}
                      </div>
                    )}
                  </div>
                ) : (
                  <Avatar className="h-12 w-12 rounded-xl">
                    {p.primaryPhotoUrl && <AvatarImage src={p.primaryPhotoUrl} alt="" className="object-cover" />}
                    <AvatarFallback className="rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                      {initialsOf(p.displayName)}
                    </AvatarFallback>
                  </Avatar>
                )}
                <div className={cn("min-w-0", layout === "strip" && "p-2.5")}>
                  <p className="truncate text-sm font-semibold">{p.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[p.age ? `${p.age} yrs` : "", p.city].filter(Boolean).join(", ")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ─── sticky action bar ─── */

export type RelationState =
  | { kind: "none" }
  | { kind: "sent"; status: MatrimonyInterestStatus }
  | { kind: "received"; status: MatrimonyInterestStatus };

export function ProfileActionBar({
  relation,
  canAct,
  noActiveProfile,
  favorited,
  favPending,
  messaging,
  canBlock,
  onSendInterest,
  onMessage,
  onToggleFavorite,
  onShare,
  onBlock,
  onReport,
  onReviewReceived,
}: {
  relation: RelationState;
  canAct: boolean;
  noActiveProfile: boolean;
  favorited: boolean;
  favPending: boolean;
  messaging: boolean;
  canBlock: boolean;
  onSendInterest: () => void;
  onMessage: () => void;
  onToggleFavorite: () => void;
  onShare: () => void;
  onBlock: () => void;
  onReport: () => void;
  onReviewReceived: () => void;
}) {
  const status = relation.kind === "none" ? null : relation.status;
  const accepted = status === "ACCEPTED";
  const sentPending = relation.kind === "sent" && status === "PENDING";
  const receivedPending = relation.kind === "received" && status === "PENDING";

  let primary: ReactNode;
  if (accepted) {
    primary = (
      <Button className="press min-h-[48px] flex-1 gap-2" onClick={onMessage} disabled={!canAct || messaging}>
        {messaging ? <Loader2 className="h-5 w-5 animate-spin" /> : <MessageCircle className="h-5 w-5" />}
        Message
      </Button>
    );
  } else if (sentPending) {
    primary = (
      <Button className="min-h-[48px] flex-1 gap-2" variant="secondary" disabled>
        <CheckCircle2 className="h-5 w-5" />
        Interest sent
      </Button>
    );
  } else if (receivedPending) {
    primary = (
      <Button className="press min-h-[48px] flex-1 gap-2" onClick={onReviewReceived}>
        <Heart className="h-5 w-5" />
        Respond to interest
      </Button>
    );
  } else {
    primary = (
      <Button className="press min-h-[48px] flex-1 gap-2" onClick={onSendInterest} disabled={!canAct || noActiveProfile}>
        <Heart className="h-5 w-5" />
        Send interest
      </Button>
    );
  }

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-30 -mx-4 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:rounded-2xl md:border md:shadow-card">
      <div className="flex items-center gap-2">
        {primary}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="press h-12 w-12 shrink-0 rounded-xl"
          onClick={onToggleFavorite}
          disabled={!canAct || favPending}
          aria-pressed={favorited}
          aria-label={favorited ? "Remove from shortlist" : "Add to shortlist"}
        >
          <Star className={cn("h-5 w-5", favorited && "fill-secondary text-secondary-foreground")} />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="press h-12 w-12 shrink-0 rounded-xl"
          onClick={onShare}
          aria-label="Share profile"
        >
          <Share2 className="h-5 w-5" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" className="press h-12 w-12 shrink-0 rounded-xl" aria-label="More options">
              <MoreVertical className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[200px]">
            {!accepted && (
              <>
                <DropdownMenuItem className="min-h-[44px] gap-2" onSelect={onMessage} disabled={!canAct || noActiveProfile || messaging}>
                  <MessageCircle className="h-4 w-4" /> Message
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem className="min-h-[44px] gap-2" onSelect={onReport}>
              <Flag className="h-4 w-4" /> Report profile
            </DropdownMenuItem>
            {canBlock && (
              <DropdownMenuItem className="min-h-[44px] gap-2 text-destructive focus:text-destructive" onSelect={onBlock}>
                <ShieldOff className="h-4 w-4" /> Block member
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {noActiveProfile && canAct && (
        <p className="mt-2 text-xs text-muted-foreground">Activate one of your matrimony profiles to send interests or messages.</p>
      )}
      {!canAct && (
        <p className="mt-2 text-xs text-muted-foreground">Activate a matrimony profile to connect with members.</p>
      )}
    </div>
  );
}

export function IdentityBlock({ profile }: { profile: MatrimonyProfileDetail }) {
  const place = [profile.city, profile.state].filter(Boolean).join(", ");
  const work = [profile.profession, place].filter(Boolean).join(" - ");
  const active = formatLastActive(profile.lastActiveAt);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold leading-tight">
          {profile.displayName}
          {profile.age ? <span className="font-semibold text-muted-foreground">, {profile.age}</span> : null}
        </h1>
        {profile.verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
            <BadgeCheck className="h-4 w-4" aria-hidden /> Verified
          </span>
        )}
      </div>
      {work && (
        <p className="flex items-center gap-2 text-sm text-foreground/80">
          <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">{work}</span>
        </p>
      )}
      {active && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" aria-hidden /> Active {active}
        </p>
      )}
    </div>
  );
}
