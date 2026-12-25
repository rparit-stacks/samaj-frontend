import {
  Bell, Newspaper, AlertTriangle, Briefcase, Users, Calendar, Image, Megaphone,
  Trophy, UserPlus, MessageSquare, type LucideIcon,
} from "lucide-react";
import type { NotificationDto } from "@/lib/api";

export interface TypeStyle { icon: LucideIcon; tone: string }

/** Icon + theme tint per notification type returned by the API. */
const TYPE_STYLES: Record<string, TypeStyle> = {
  CONTACT_REQUEST: { icon: UserPlus, tone: "bg-primary/10 text-primary" },
  MESSAGE: { icon: MessageSquare, tone: "bg-primary/10 text-primary" },
  COMMUNITY: { icon: Users, tone: "bg-secondary/20 text-secondary-foreground" },
  EVENT: { icon: Calendar, tone: "bg-secondary/20 text-secondary-foreground" },
  NEWS: { icon: Newspaper, tone: "bg-secondary/20 text-secondary-foreground" },
  ACHIEVEMENT: { icon: Trophy, tone: "bg-secondary/20 text-secondary-foreground" },
  INFO: { icon: Image, tone: "bg-secondary/20 text-secondary-foreground" },
  ALERT: { icon: AlertTriangle, tone: "bg-destructive/10 text-destructive" },
  SECURITY: { icon: AlertTriangle, tone: "bg-destructive/10 text-destructive" },
  SYSTEM: { icon: Megaphone, tone: "bg-accent/10 text-accent" },
  JOB: { icon: Briefcase, tone: "bg-accent/10 text-accent" },
};

const FALLBACK: TypeStyle = { icon: Bell, tone: "bg-muted text-muted-foreground" };

export function styleForType(rawType: string | null | undefined): TypeStyle {
  const t = (rawType ?? "").toUpperCase();
  if (TYPE_STYLES[t]) return TYPE_STYLES[t];
  // Types are free-form strings on the backend; match known prefixes too.
  const prefix = Object.keys(TYPE_STYLES).find((k) => t.startsWith(k));
  return prefix ? TYPE_STYLES[prefix] : FALLBACK;
}

export type FilterKey = "all" | "unread" | "people" | "community" | "emergency" | "system";

export const FILTERS: { value: FilterKey; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "people", label: "People" },
  { value: "community", label: "Community" },
  { value: "emergency", label: "Emergency" },
  { value: "system", label: "System" },
];

const TYPE_FILTERS: Record<string, (t: string) => boolean> = {
  people: (t) => t === "CONTACT_REQUEST" || t === "MESSAGE",
  community: (t) =>
    t === "COMMUNITY" || t === "EVENT" || t === "NEWS" || t === "ACHIEVEMENT" || t === "INFO",
  emergency: (t) => t === "ALERT" || t === "SECURITY",
  system: (t) => t === "SYSTEM" || t.startsWith("JOB"),
};

export function matchesFilter(n: NotificationDto, filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "unread") return !n.read;
  return TYPE_FILTERS[filter]((n.type ?? "").toUpperCase());
}

export function formatRelativeTime(createdAt: string): string {
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return "";
  const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString();
}

export type GroupLabel = "Today" | "Yesterday" | "Earlier this week" | "Older";
const GROUP_ORDER: GroupLabel[] = ["Today", "Yesterday", "Earlier this week", "Older"];

function groupOf(createdAt: string): GroupLabel {
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return "Older";
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const dayMs = 86400000;
  const t = d.getTime();
  if (t >= startOfToday.getTime()) return "Today";
  if (t >= startOfToday.getTime() - dayMs) return "Yesterday";
  if (t >= startOfToday.getTime() - 6 * dayMs) return "Earlier this week";
  return "Older";
}

export function groupNotifications(items: NotificationDto[]): { label: GroupLabel; items: NotificationDto[] }[] {
  const map = new Map<GroupLabel, NotificationDto[]>();
  for (const n of items) {
    const g = groupOf(n.createdAt);
    map.set(g, [...(map.get(g) ?? []), n]);
  }
  return GROUP_ORDER.filter((g) => map.has(g)).map((label) => ({ label, items: map.get(label)! }));
}
