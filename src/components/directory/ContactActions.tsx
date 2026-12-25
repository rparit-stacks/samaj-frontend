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

/** Call / WhatsApp / Email actions rendered as real links (safe inside cards, large tap targets). */
export function ContactActions({ contacts, variant = "icon", className }: Props) {
  const items = [
    contacts.phone && {
      key: "call",
      label: "Call",
      href: `tel:${contacts.phone.replace(/[^\d+]/g, "")}`,
      icon: Phone,
      tone: "text-primary bg-primary/10 hover:bg-primary/20",
    },
    contacts.whatsapp && {
      key: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/${toWhatsAppNumber(contacts.whatsapp)}`,
      icon: MessageCircle,
      external: true,
      tone: "text-green-700 bg-green-500/10 hover:bg-green-500/20",
    },
    contacts.email && {
      key: "email",
      label: "Email",
      href: `mailto:${contacts.email}`,
      icon: Mail,
      tone: "text-primary bg-primary/10 hover:bg-primary/20",
    },
  ].filter(Boolean) as Array<{
    key: string; label: string; href: string; icon: typeof Phone; external?: boolean; tone: string;
  }>;

  if (items.length === 0) return null;

  return (
    <div className={cn(variant === "full" ? "grid grid-cols-3 gap-2" : "flex gap-2", className)}>
      {items.map(({ key, label, href, icon: Icon, external, tone }) => (
        <a
          key={key}
          href={href}
          onClick={stop}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          aria-label={label}
          title={label}
          className={cn(
            "inline-flex items-center justify-center rounded-full font-medium transition-colors",
            variant === "full"
              ? "min-h-12 flex-col gap-1 rounded-xl px-2 py-2 text-xs sm:flex-row sm:gap-2 sm:text-sm"
              : "h-10 w-10",
            tone,
          )}
        >
          <Icon className={variant === "full" ? "h-5 w-5" : "h-4 w-4"} />
          {variant === "full" && <span>{label}</span>}
        </a>
      ))}
    </div>
  );
}
