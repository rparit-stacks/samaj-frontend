import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Loader2, X, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initialsOf, timeAgo } from "@/components/feeds/utils";
import { matrimonyApi, type MatrimonyInterest, type MatrimonyInterestStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

/* ─── stat tiles ─── */

export function StatTile({
  icon: Icon,
  label,
  value,
  onClick,
  to,
  index,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  onClick?: () => void;
  to?: string;
  index: number;
}) {
  const inner = (
    <>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 text-left">
        <p className={cn("text-2xl font-bold leading-none", value === 0 && "text-muted-foreground/70")}>{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      </div>
      {(onClick || to) && <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  const cls = "rise-in flex min-h-[72px] items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card";
  const style = { "--i": index } as React.CSSProperties;
  if (to)
    return (
      <Link to={to} className={cn(cls, "press-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")} style={style}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn(cls, "press-sm w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")} style={style}>
        {inner}
      </button>
    );
  return (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}

export function StatTilesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-border/60 bg-card p-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-10" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── section shell ─── */

export function DashSection({
  id,
  title,
  subtitle,
  children,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4 space-y-3" aria-label={title}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3">
          <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/* ─── interest row ─── */

const STATUS_STYLE: Record<MatrimonyInterestStatus, { label: string; cls: string }> = {
  PENDING: { label: "Pending", cls: "bg-secondary/25 text-secondary-foreground" },
  ACCEPTED: { label: "Accepted", cls: "bg-success/10 text-success" },
  REJECTED: { label: "Declined", cls: "bg-muted text-muted-foreground" },
  WITHDRAWN: { label: "Withdrawn", cls: "bg-muted text-muted-foreground" },
};

export function InterestRow({
  interest,
  direction,
  busy,
  onAccept,
  onDecline,
}: {
  interest: MatrimonyInterest;
  direction: "received" | "sent";
  /** "accept" | "decline" while a mutation for this row is running. */
  busy?: "accept" | "decline" | null;
  onAccept?: () => void;
  onDecline?: () => void;
}) {
  const otherId = direction === "received" ? interest.fromProfileId : interest.toProfileId;
  const { data: p, isLoading } = useQuery({
    queryKey: ["matrimony-profile", otherId],
    queryFn: () => matrimonyApi.getProfile(otherId),
    enabled: !!otherId,
    staleTime: 60_000,
  });
  const name = isLoading ? "" : p?.displayName ?? "Member";
  const sub = p ? [p.age ? `${p.age} yrs` : "", p.profession, p.city].filter(Boolean).join(", ") : "";
  const st = STATUS_STYLE[interest.status];
  const actionable = direction === "received" && interest.status === "PENDING";

  return (
    <li className="rounded-2xl border border-border/60 bg-card p-3 shadow-card">
      <Link
        to={`/matrimony/${otherId}`}
        className="press-sm flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="h-12 w-12 shrink-0">
          {p?.photoUrls?.[0] && <AvatarImage src={p.photoUrls[0]} alt="" className="object-cover" />}
          <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
            {isLoading ? "" : initialsOf(name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          ) : (
            <>
              <p className="truncate text-sm font-semibold">{name}</p>
              {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
              <p className="text-xs text-muted-foreground">{timeAgo(interest.createdAt)}</p>
            </>
          )}
        </div>
        {!actionable && (
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", st.cls)}>{st.label}</span>
        )}
      </Link>

      {interest.message && (
        <p className="mt-2 rounded-xl bg-muted/60 px-3 py-2 text-sm text-foreground/80">&ldquo;{interest.message}&rdquo;</p>
      )}

      {actionable && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            className="press min-h-[44px] gap-2"
            onClick={onDecline}
            disabled={!!busy}
            aria-label={`Decline interest from ${name || "member"}`}
          >
            {busy === "decline" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
            Decline
          </Button>
          <Button
            type="button"
            className="press min-h-[44px] gap-2"
            onClick={onAccept}
            disabled={!!busy}
            aria-label={`Accept interest from ${name || "member"}`}
          >
            {busy === "accept" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Accept
          </Button>
        </div>
      )}
    </li>
  );
}
