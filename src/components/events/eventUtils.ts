export const EVENT_TYPES = [
  { id: "wedding", label: "Wedding" },
  { id: "meeting", label: "Meeting" },
  { id: "cultural", label: "Cultural" },
  { id: "religious", label: "Religious" },
  { id: "social", label: "Social" },
  { id: "sports", label: "Sports" },
  { id: "other", label: "Other" },
];

export function typeLabel(type: string): string {
  const found = EVENT_TYPES.find((t) => t.id === type.toLowerCase());
  if (found) return found.label;
  return type ? type.charAt(0).toUpperCase() + type.slice(1) : "Event";
}

/** Parses a YYYY-MM-DD string as a local date (no timezone shift). */
export function parseEventDate(date: string): Date | null {
  if (!date) return null;
  const d = new Date(date.length <= 10 ? `${date}T00:00:00` : date);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dateParts(date: string): { day: string; month: string; weekday: string } | null {
  const d = parseEventDate(date);
  if (!d) return null;
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString("en-US", { month: "short" }),
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
  };
}

export function longDate(date: string): string {
  const d = parseEventDate(date);
  return d ? d.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : date;
}

export function initialsOf(name?: string | null): string {
  if (!name) return "";
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function mapsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}
