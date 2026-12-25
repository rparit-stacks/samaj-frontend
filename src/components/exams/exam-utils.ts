import type { ExamDto } from "@/lib/api";

export function parseDay(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Whole days from today to the date (negative when past). Null when the date is missing or invalid. */
export function daysUntil(iso: string | null | undefined): number | null {
  const d = parseDay(iso);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

export function formatDate(iso: string | null | undefined, withYear = true): string {
  const d = parseDay(iso);
  if (!d) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

export function formatDateLong(iso: string | null | undefined): string {
  const d = parseDay(iso);
  if (!d) return "";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function typeLabel(raw: string): string {
  const t = raw.trim();
  if (!t) return "Other";
  return t.length <= 5 && t === t.toLowerCase() ? t.toUpperCase() : t.charAt(0).toUpperCase() + t.slice(1);
}

export type DeadlineTone = "closed" | "urgent" | "soon" | "open";

export interface Deadline {
  label: string;
  tone: DeadlineTone;
  closed: boolean;
  days: number | null;
}

/** Days-left chip data computed from the real last date. Null when nothing can be said. */
export function deadlineOf(exam: Pick<ExamDto, "lastDate" | "expired">): Deadline | null {
  const days = daysUntil(exam.lastDate);
  if (exam.expired || (days !== null && days < 0)) return { label: "Closed", tone: "closed", closed: true, days };
  if (days === null) return null;
  if (days === 0) return { label: "Last day today", tone: "urgent", closed: false, days };
  const label = days === 1 ? "1 day left" : `${days} days left`;
  return { label, tone: days <= 3 ? "urgent" : days <= 7 ? "soon" : "open", closed: false, days };
}

export const DEADLINE_TONE: Record<DeadlineTone, string> = {
  closed: "bg-muted text-muted-foreground",
  urgent: "bg-destructive/10 text-destructive",
  soon: "bg-secondary/25 text-secondary-foreground",
  open: "bg-success/10 text-success",
};

/** Open exams by nearest deadline, then open without a date, then closed (most recently closed first). */
export function compareByDeadline(a: ExamDto, b: ExamDto): number {
  const rank = (e: ExamDto) => {
    const d = deadlineOf(e);
    if (d?.closed) return 2;
    return d ? 0 : 1;
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  const da = parseDay(a.lastDate)?.getTime() ?? 0;
  const db = parseDay(b.lastDate)?.getTime() ?? 0;
  return ra === 2 ? db - da : da - db;
}
