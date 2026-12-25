import { Phone, MessageCircle, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { toWhatsAppNumber } from "@/lib/directoryActions";
import type { DirectoryActionDto } from "@/lib/api";

export interface ResolvedContacts {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
}

/**
 * Picks the call / WhatsApp / email targets from the privacy-filtered data the
 * backend returned. Nothing is invented: a channel is only returned when the
 * server sent a value for it (hidden numbers never reach the client).
 */
export function resolveContacts(
  actions: DirectoryActionDto[] | undefined,
  fallback?: { phone?: string | null; email?: string | null },
): ResolvedContacts {
  const find = (type: string) =>
    (actions ?? []).find((a) => (a.type ?? "").toUpperCase() === type && (a.value ?? "").trim())?.value.trim() ?? null;
  const phone = find("CALL") ?? (fallback?.phone?.trim() || null);
  const whatsapp = find("WHATSAPP") ?? (find("CALL") ? null : fallback?.phone?.trim() || null);
  const email = find("EMAIL") ?? (fallback?.email?.trim() || null);
  return {
    phone: phone && phone.replace(/\D/g, "").length >= 7 ? phone : null,
    whatsapp: whatsapp && whatsapp.replace(/\D/g, "").length >= 7 ? whatsapp : null,
    email,
  };
}

interface Props {
  contacts: ResolvedContacts;
  /** "icon" = compact round buttons for cards; "full" = labelled large buttons. */
  variant?: "icon" | "full";
  className?: string;
}

const stop = (e: React.MouseEvent) => e.stopPropagation();

/** Call / WhatsApp / Email actions rendered as real links (safe inside cards, 44 px+ tap targets). */
export function ContactActions({ contacts, variant = "icon", className }: Props) {
  const items = [
    contacts.phone && {
      key: "call",
      label: "Call",
      href: `tel:${contacts.phone.replace(/[^\d+]/g, "")}`,
      icon: Phone,
      tone: "text-primary bg-primary/10 active:bg-primary/20",
    },
    contacts.whatsapp && {
      key: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/${toWhatsAppNumber(contacts.whatsapp)}`,
      icon: MessageCircle,
      external: true,
      tone: "text-success bg-success/10 active:bg-success/20",
    },
    contacts.email && {
      key: "email",
      label: "Email",
      href: `mailto:${contacts.email}`,
      icon: Mail,
      tone: "text-accent bg-accent/10 active:bg-accent/20",
    },
  ].filter(Boolean) as Array<{
    key: string; label: string; href: string; icon: typeof Phone; external?: boolean; tone: string;
  }>;

  if (items.length === 0) return null;

  return (
    <div className={cn(variant === "full" ? "grid gap-2" : "flex gap-2", className)}
      style={variant === "full" ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` } : undefined}
    >
      {items.map(({ key, label, href, icon: Icon, external, tone }) => (
        <a
          key={key}
          href={href}
          onClick={stop}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          aria-label={label}
          title={label}
          className={cn(
            "press inline-flex select-none items-center justify-center font-medium",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            variant === "full"
              ? "min-h-14 flex-col gap-1 rounded-2xl px-2 py-2 text-xs font-semibold sm:flex-row sm:gap-2 sm:text-sm"
              : "h-11 w-11 rounded-full",
            tone,
          )}
        >
          <Icon className={variant === "full" ? "h-5 w-5" : "h-[18px] w-[18px]"} />
          {variant === "full" && <span>{label}</span>}
        </a>
      ))}
    </div>
  );
}
