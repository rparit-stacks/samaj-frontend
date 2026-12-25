import type { AchievementDetailDto, AchievementFieldItem } from "@/lib/api";

const upper = (f: AchievementFieldItem) => (f.type || "").toUpperCase();
const filled = (f: AchievementFieldItem) => !!f.value?.trim();

/** Every photo the submitter attached, in order. */
export function photosOf(a: Pick<AchievementDetailDto, "fields">): string[] {
  return (a.fields ?? []).filter((f) => upper(f) === "IMAGE" && filled(f)).map((f) => f.value.trim());
}

export function descriptionOf(a: Pick<AchievementDetailDto, "fields">): string {
  return (a.fields ?? []).find((f) => upper(f) === "LONG_TEXT" && filled(f))?.value.trim() ?? "";
}

/** First date the submitter entered (the date of the achievement), as a Date, or null. */
export function achievedDateOf(a: Pick<AchievementDetailDto, "fields">): Date | null {
  const f = (a.fields ?? []).find((x) => upper(x) === "DATE" && filled(x));
  if (!f) return null;
  const d = new Date(f.value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A category only exists when the submitter filled a text field called "Category". Nothing is invented. */
export function categoryOf(a: Pick<AchievementDetailDto, "fields">): string {
  const f = (a.fields ?? []).find((x) => upper(x) === "TEXT" && /^category$/i.test(x.label.trim()) && filled(x));
  return f?.value.trim() ?? "";
}

/** Fields that are not already shown as photo, description, date or category. */
export function extraFieldsOf(a: Pick<AchievementDetailDto, "fields">): AchievementFieldItem[] {
  const firstDesc = (a.fields ?? []).find((f) => upper(f) === "LONG_TEXT" && filled(f));
  const firstDate = (a.fields ?? []).find((f) => upper(f) === "DATE" && filled(f));
  return (a.fields ?? []).filter((f) => {
    if (!filled(f)) return false;
    if (upper(f) === "IMAGE") return false;
    if (f === firstDesc || f === firstDate) return false;
    if (upper(f) === "TEXT" && /^category$/i.test(f.label.trim())) return false;
    return true;
  });
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export const STATUS_META: Record<string, { label: string; tone: string }> = {
  APPROVED: { label: "Approved", tone: "bg-success/10 text-success" },
  PENDING: { label: "Pending review", tone: "bg-secondary/25 text-secondary-foreground" },
  REJECTED: { label: "Rejected", tone: "bg-destructive/10 text-destructive" },
};

export function statusMeta(status: string) {
  return STATUS_META[status?.toUpperCase()] ?? { label: status || "Unknown", tone: "bg-muted text-muted-foreground" };
}
