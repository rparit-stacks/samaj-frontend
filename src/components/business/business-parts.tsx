import { Link } from "react-router-dom";
import {
  Phone, MessageCircle, Globe, Mail, MapPin, Star, ChevronRight,
  CheckCircle2, Clock, XCircle, Ban, type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toWhatsAppNumber } from "@/lib/directoryActions";
import type { BusinessSummaryDto } from "@/lib/api";

/** Category taxonomy used by the listing form and the directory filter. */
export const BUSINESS_CATEGORIES = [
  "Food & Dining", "Retail", "Services", "Health",
  "Education", "Technology", "Other",
] as const;

export const stagger = (i: number) => ({ "--i": Math.min(i, 8) }) as React.CSSProperties;

export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "B";
}

// ---- Link helpers (all plain links, no window.open) ----------------------

export function usablePhone(raw?: string | null): string | null {
  const v = (raw ?? "").trim();
  return v && v.replace(/\D/g, "").length >= 7 ? v : null;
}
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const waHref = (phone: string) => `https://wa.me/${toWhatsAppNumber(phone)}`;
export function websiteHref(raw?: string | null): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}
export const mapsHref = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

// ---- Status chip (values come from the API) ------------------------------

type Status = BusinessSummaryDto["status"];

export const STATUS_META: Record<Status, { label: string; icon: LucideIcon; tile: string; icontone: string }> = {
  APPROVED: { label: "Live", icon: CheckCircle2, tile: "bg-success/10 border-success/30", icontone: "text-success" },
  PENDING: { label: "Under review", icon: Clock, tile: "bg-warning/15 border-warning/40", icontone: "text-warning" },
  REJECTED: { label: "Rejected", icon: XCircle, tile: "bg-destructive/10 border-destructive/30", icontone: "text-destructive" },
  BANNED: { label: "Suspended", icon: Ban, tile: "bg-muted border-border", icontone: "text-muted-foreground" },
};

export function StatusChip({ status, className }: { status: Status; className?: string }) {
  const m = STATUS_META[status] ?? STATUS_META.PENDING;
  const Icon = m.icon;
  return (
    <span className={cn("inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold text-foreground", m.tile, className)}>
      <Icon className={cn("h-3.5 w-3.5", m.icontone)} aria-hidden />
      {m.label}
    </span>
  );
}

export function CategoryChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-6 items-center rounded-full bg-primary/10 px-2.5 text-xs font-medium text-primary">
      {children}
    </span>
  );
}

// ---- Thumbnail: fixed square, initials fallback --------------------------

export function BusinessThumb({ photo, name, className }: { photo?: string | null; name: string; className?: string }) {
  return (
    <div className={cn("relative aspect-square shrink-0 overflow-hidden rounded-xl bg-primary/10", className)}>
      {photo ? (
        <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-lg font-bold text-primary" aria-hidden>
          {initialsOf(name)}
        </div>
      )}
    </div>
  );
}

// ---- Quick actions (44 px, only when data exists) ------------------------

const actionBase =
  "press inline-flex select-none items-center justify-center gap-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export function QuickActions({
  phone, website, email, large, className,
}: { phone?: string | null; website?: string | null; email?: string | null; large?: boolean; className?: string }) {
  const p = usablePhone(phone);
  const w = websiteHref(website);
  const e = (email ?? "").trim() || null;
  const items = [
    p && { key: "call", label: "Call", href: telHref(p), icon: Phone, tone: "bg-primary text-primary-foreground active:bg-primary/90", ext: false },
    p && { key: "wa", label: "WhatsApp", href: waHref(p), icon: MessageCircle, tone: "bg-success/10 text-foreground active:bg-success/20", iconTone: "text-success", ext: true },
    w && { key: "web", label: "Website", href: w, icon: Globe, tone: "bg-accent/10 text-foreground active:bg-accent/20", iconTone: "text-accent", ext: true },
    e && { key: "mail", label: "Email", href: `mailto:${e}`, icon: Mail, tone: "bg-muted text-foreground active:bg-muted/70", iconTone: "text-muted-foreground", ext: false },
  ].filter(Boolean) as Array<{ key: string; label: string; href: string; icon: LucideIcon; tone: string; iconTone?: string; ext: boolean }>;
  if (items.length === 0) return null;
  return (
    <div
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${large ? Math.min(items.length, 2) : items.length}, minmax(0, 1fr))` }}
    >
      {items.map(({ key, label, href, icon: Icon, tone, iconTone, ext }) => (
        <a
          key={key}
          href={href}
          {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={cn(actionBase, large ? "min-h-12 rounded-2xl px-3 text-sm" : "min-h-11 rounded-xl px-3 text-sm", tone)}
        >
          <Icon className={cn("h-[18px] w-[18px]", iconTone)} aria-hidden />
          {label}
        </a>
      ))}
    </div>
  );
}

// ---- List card -----------------------------------------------------------

export function BusinessCard({ b, index = 0 }: { b: BusinessSummaryDto; index?: number }) {
  const hasPhone = !!usablePhone(b.phone);
  return (
    <article
      className="rise-in overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card"
      style={stagger(index)}
    >
      <Link
        to={`/business/${b.id}`}
        className="press-sm flex items-center gap-3 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <BusinessThumb photo={b.firstPhoto} name={b.name} className="w-20" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug">{b.name}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {b.category && <CategoryChip>{b.category}</CategoryChip>}
            {b.featured && (
              <span className="inline-flex min-h-6 items-center gap-1 rounded-full bg-secondary px-2.5 text-xs font-semibold text-secondary-foreground">
                <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
              </span>
            )}
          </div>
          {b.city && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{b.city}</span>
            </p>
          )}
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/50" aria-hidden />
      </Link>
      {hasPhone && (
        <QuickActions phone={b.phone} className="border-t border-border/50 p-2" />
      )}
    </article>
  );
}

// ---- Skeletons (same geometry as the final layout) -----------------------

export function BusinessCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card" aria-hidden>
      <div className="flex items-center gap-3 p-3">
        <Skeleton className="aspect-square w-20 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border/50 p-2">
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-11 rounded-xl" />
      </div>
    </div>
  );
}

export function BusinessListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading businesses">
      {Array.from({ length: count }).map((_, i) => <BusinessCardSkeleton key={i} />)}
    </div>
  );
}

export function BusinessDetailSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading business">
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-12 rounded-2xl" />
        <Skeleton className="h-12 rounded-2xl" />
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-20 w-full rounded-2xl" />
    </div>
  );
}

export function BusinessFormSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading listing">
      {[4, 3, 2, 2].map((rows, s) => (
        <div key={s} className="space-y-5 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function MyListingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading your businesses">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
          <div className="flex items-center gap-3 p-3">
            <Skeleton className="aspect-square w-16 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-border/50 p-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
