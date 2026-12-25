import { Link } from "react-router-dom";
import {
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  Clock,
  Eye,
  Users,
  Pencil,
  Trash2,
  CheckCircle2,
  ChevronDown,
  Droplets,
  Loader2,
  Siren,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EmergencyItem } from "@/lib/api";
import {
  STATUS_CONFIG,
  TYPE_LABELS,
  bloodGroupFrom,
  isActiveStatus,
  locationString,
  stripBloodLine,
  timeAgo,
  toWhatsAppNumber,
} from "./emergency-utils";

interface Props {
  item: EmergencyItem;
  isOwner: boolean;
  expanded: boolean;
  deleting: boolean;
  index: number;
  onToggle: () => void;
  onContact: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onResolve: () => void;
  onHelpers: () => void;
}

export function EmergencyListCard({
  item: e,
  isOwner,
  expanded,
  deleting,
  index,
  onToggle,
  onContact,
  onEdit,
  onDelete,
  onResolve,
  onHelpers,
}: Props) {
  const cfg = STATUS_CONFIG[e.status] ?? STATUS_CONFIG.OPEN;
  const active = isActiveStatus(e.status);
  const location = locationString(e);
  const blood = e.type === "BLOOD" ? bloodGroupFrom(e.description) : null;
  const body = blood ? stripBloodLine(e.description) : e.description;
  const phone = e.contactPreferences.phone?.trim() || null;
  const whatsapp = e.contactPreferences.whatsapp?.trim() || null;
  const email = e.contactPreferences.email?.trim() || null;

  return (
    <article
      className={cn(
        "rise-in overflow-hidden rounded-2xl border bg-card shadow-card",
        active ? "border-emergency/30" : "border-border",
      )}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="press-sm flex w-full items-start gap-3 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div
          className={cn(
            "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            active ? "bg-emergency/10 text-emergency" : "bg-muted text-muted-foreground",
          )}
        >
          <Siren className="h-5 w-5" aria-hidden />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 text-base font-semibold leading-snug text-foreground">{e.title}</h3>
            <ChevronDown
              className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
              aria-hidden
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold text-foreground",
                cfg.chip,
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", cfg.dot)} aria-hidden />
              {cfg.label}
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground">
              {TYPE_LABELS[e.type] ?? e.type}
            </span>
            {blood && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emergency/30 bg-emergency/10 px-2.5 py-1 text-xs font-semibold text-foreground">
                <Droplets className="h-3 w-3 text-emergency" aria-hidden />
                {blood}
              </span>
            )}
          </div>

          <p className={cn("text-sm leading-relaxed text-foreground/80", !expanded && "line-clamp-2")}>{body}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {location && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className={cn(!expanded && "truncate")}>{location}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {timeAgo(e.createdAt)}
            </span>
            {e.creatorDisplayName && <span className="font-medium text-foreground/70">by {e.creatorDisplayName}</span>}
          </div>
        </div>
      </button>

      {active && (phone || whatsapp) && (
        <div className="grid grid-cols-2 gap-3 px-4 pb-4">
          {phone ? (
            <Button className="press min-h-[48px] bg-emergency text-emergency-foreground hover:bg-emergency/90" asChild>
              <a href={`tel:${phone}`} onClick={onContact}>
                <Phone className="h-4 w-4" aria-hidden />
                Call
              </a>
            </Button>
          ) : null}
          {whatsapp && (
            <Button variant="outline" className={cn("press min-h-[48px] border-success/50", !phone && "col-span-2")} asChild>
              <a
                href={`https://wa.me/${toWhatsAppNumber(whatsapp)}?text=${encodeURIComponent(
                  `Hi, I saw your emergency on Samaj.\nI want to help you.\nEmergency ID: ${e.id}\nTitle: ${e.title}`,
                )}`}
                target="_blank"
                rel="noreferrer"
                onClick={onContact}
              >
                <MessageCircle className="h-4 w-4 text-success" aria-hidden />
                WhatsApp
              </a>
            </Button>
          )}
        </div>
      )}

      {expanded && (
        <div className="space-y-4 border-t border-border px-4 py-4">
          <dl className="space-y-2 text-sm">
            {e.landmark && (
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Landmark</dt>
                <dd className="min-w-0 text-foreground">{e.landmark}</dd>
              </div>
            )}
            {e.locationDescription && e.city && (
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Details</dt>
                <dd className="min-w-0 text-foreground">{e.locationDescription}</dd>
              </div>
            )}
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-muted-foreground">Happened</dt>
              <dd className="min-w-0 text-foreground">{new Date(e.emergencyAt).toLocaleString()}</dd>
            </div>
            {e.creatorDisplayName && (
              <div className="flex items-center gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Posted by</dt>
                <dd className="min-w-0">
                  <Link
                    to={`/user/${e.creatorUserId}`}
                    className="inline-flex items-center gap-2 font-medium text-foreground underline-offset-2 hover:underline"
                  >
                    {e.creatorPhotoUrl && (
                      <img src={e.creatorPhotoUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
                    )}
                    {e.creatorDisplayName}
                  </Link>
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" aria-hidden />
              {e.viewCount} views
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden />
              {e.helperCount} helpers
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            {active && email && (
              <Button variant="outline" className="press min-h-[48px]" asChild>
                <a
                  href={`mailto:${email}?subject=${encodeURIComponent(`Emergency Help - ${e.title}`)}&body=${encodeURIComponent(
                    `Hi, I saw your emergency (ID: ${e.id}) on Samaj and I want to help.`,
                  )}`}
                  onClick={onContact}
                >
                  <Mail className="h-4 w-4" aria-hidden />
                  Email
                </a>
              </Button>
            )}
            <Button variant="outline" className="press min-h-[48px]" onClick={onHelpers}>
              <Users className="h-4 w-4" aria-hidden />
              Helpers ({e.helperCount})
            </Button>
          </div>

          {isOwner && active && (
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
              <Button className="press min-h-[48px] bg-success text-success-foreground hover:bg-success/90" onClick={onResolve}>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                Mark resolved
              </Button>
              <Button variant="outline" className="press min-h-[48px]" onClick={onEdit}>
                <Pencil className="h-4 w-4" aria-hidden />
                Edit
              </Button>
              <Button
                variant="outline"
                className="press min-h-[48px] border-destructive/40 text-destructive hover:bg-destructive/10"
                disabled={deleting}
                onClick={onDelete}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
                {deleting ? "Deleting" : "Delete"}
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
