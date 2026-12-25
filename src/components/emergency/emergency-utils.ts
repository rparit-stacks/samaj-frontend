import type { EmergencyItem, EmergencyStatus } from "@/lib/api";

export const ACTIVE_STATUSES: EmergencyStatus[] = ["OPEN", "IN_PROGRESS", "HELP_RECEIVED"];

export const isActiveStatus = (s: EmergencyStatus) => ACTIVE_STATUSES.includes(s);

/** Chips use a tinted fill with normal foreground text (readable) and a coloured dot for the status colour. */
export const STATUS_CONFIG: Record<EmergencyStatus, { label: string; chip: string; dot: string }> = {
  OPEN: { label: "Open", chip: "bg-emergency/10 border-emergency/30", dot: "bg-emergency" },
  IN_PROGRESS: { label: "In progress", chip: "bg-warning/15 border-warning/40", dot: "bg-warning" },
  HELP_RECEIVED: { label: "Help received", chip: "bg-accent/10 border-accent/30", dot: "bg-accent" },
  RESOLVED: { label: "Resolved", chip: "bg-success/10 border-success/30", dot: "bg-success" },
  CANCELLED: { label: "Cancelled", chip: "bg-muted border-border", dot: "bg-muted-foreground" },
  CLOSED: { label: "Closed", chip: "bg-muted border-border", dot: "bg-muted-foreground" },
};

export const TYPE_LABELS: Record<string, string> = {
  MEDICAL: "Medical",
  ACCIDENT: "Accident",
  FINANCIAL: "Financial",
  BLOOD: "Blood",
  OTHER: "Other",
};

export function locationString(e: EmergencyItem): string | null {
  if (e.city) return [e.area, e.city, e.state, e.country].filter(Boolean).join(", ");
  return e.locationDescription || null;
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/** wa.me wants digits only; bare 10-digit Indian numbers get the 91 prefix. */
export function toWhatsAppNumber(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.startsWith("0") && d.length === 11) return `91${d.slice(1)}`;
  return d;
}

/** The blood group the create form appends to the description ("Blood group required: O+"). */
export function bloodGroupFrom(description: string): string | null {
  const m = description.match(/Blood group required:\s*(AB|A|B|O)([+-])/i);
  return m ? `${m[1].toUpperCase()}${m[2]}` : null;
}

export function stripBloodLine(description: string): string {
  return description.replace(/\n*Blood group required:\s*(AB|A|B|O)[+-]\s*$/i, "").trim();
}
