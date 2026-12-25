import type { ChatParticipantSummary } from "@/lib/api";

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Limits match the backend: images up to 15 MB, every other file up to 25 MB. */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const FILE_ACCEPT = "application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.txt";
export const IMAGE_ACCEPT = "image/*";

const ALLOWED_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip", "rar", "txt"];

export const isImageFile = (file: File) => file.type.startsWith("image/");

/** Returns a user-facing problem with the file, or null when it can be sent. */
export function validateAttachment(file: File): string | null {
  if (file.size === 0) return "That file is empty.";
  if (isImageFile(file)) {
    return file.size > MAX_IMAGE_BYTES ? `Images must be 15 MB or smaller (this one is ${formatBytes(file.size)}).` : null;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) return "This file type is not supported. Send an image, PDF, Office document, zip or text file.";
  return file.size > MAX_FILE_BYTES ? `Files must be 25 MB or smaller (this one is ${formatBytes(file.size)}).` : null;
}

/** Compact time for the conversation list: clock time today, then Yesterday, weekday, date. */
export function listTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(new Date()) - startOf(d)) / 86400000);
  if (diff <= 0) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: diff > 300 ? "2-digit" : undefined });
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export const dayKeyOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export function otherParticipantOf(participants: ChatParticipantSummary[], myId?: string) {
  return participants.find((p) => p.userId !== myId);
}
