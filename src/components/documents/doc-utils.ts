import type { DocumentDto } from "@/lib/api";

/** Static filter/category choices (UI copy, not data). The backend stores the category as free text. */
export const DOC_CATEGORIES = [
  { id: "notices", label: "Notices" },
  { id: "forms", label: "Forms" },
  { id: "legal", label: "Legal" },
  { id: "educational", label: "Educational" },
  { id: "financial", label: "Financial" },
];

export function categoryLabel(raw: string) {
  const known = DOC_CATEGORIES.find((c) => c.id === raw.toLowerCase());
  if (known) return known.label;
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "Other";
}

export function formatDocDate(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatFileSize(bytes: number | null | undefined) {
  if (bytes == null || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type FileKind = "pdf" | "doc" | "sheet" | "slides" | "image" | "text" | "other";

const EXT_KIND: Record<string, FileKind> = {
  pdf: "pdf",
  doc: "doc", docx: "doc", rtf: "doc", odt: "doc",
  xls: "sheet", xlsx: "sheet", csv: "sheet", ods: "sheet",
  ppt: "slides", pptx: "slides",
  jpg: "image", jpeg: "image", png: "image", gif: "image", webp: "image", heic: "image", bmp: "image",
  txt: "text",
};

/** Works from the real file name first, then the mime type. */
export function fileKind(name?: string | null, mime?: string | null): FileKind {
  const ext = name?.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  if (ext && EXT_KIND[ext]) return EXT_KIND[ext];
  const m = (mime ?? "").toLowerCase();
  if (m === "application/pdf") return "pdf";
  if (m.startsWith("image/")) return "image";
  if (m.includes("word") || m.includes("rtf")) return "doc";
  if (m.includes("excel") || m.includes("spreadsheet") || m === "text/csv") return "sheet";
  if (m.includes("powerpoint") || m.includes("presentation")) return "slides";
  if (m.startsWith("text/")) return "text";
  return "other";
}

export function docKind(doc: Pick<DocumentDto, "fileName" | "fileType" | "fileUrl">): FileKind {
  return fileKind(doc.fileName || doc.fileUrl.split("?")[0], doc.fileType);
}

export const KIND_LABEL: Record<FileKind, string> = {
  pdf: "PDF", doc: "DOC", sheet: "XLS", slides: "PPT", image: "IMG", text: "TXT", other: "FILE",
};

export const KIND_TONE: Record<FileKind, string> = {
  pdf: "bg-emergency/10 text-emergency",
  doc: "bg-accent/10 text-accent",
  sheet: "bg-success/10 text-success",
  slides: "bg-secondary/20 text-secondary-foreground",
  image: "bg-secondary/20 text-secondary-foreground",
  text: "bg-muted text-muted-foreground",
  other: "bg-primary/10 text-primary",
};

export const MAX_IMAGE_DOC_BYTES = 15 * 1024 * 1024;
export const MAX_FILE_DOC_BYTES = 25 * 1024 * 1024;
const BLOCKED_EXT = ["html", "htm", "xhtml", "svg", "js", "mjs", "exe"];

/** Returns an error message, or null when the file is acceptable (mirrors the backend rules). */
export function validateDocFile(file: File): string | null {
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (BLOCKED_EXT.includes(ext)) return `.${ext} files are not allowed. Choose a PDF, Office document or image.`;
  const isImage = file.type.startsWith("image/") || EXT_KIND[ext] === "image";
  const limit = isImage ? MAX_IMAGE_DOC_BYTES : MAX_FILE_DOC_BYTES;
  if (file.size > limit) return `This file is ${formatFileSize(file.size)}. The limit is ${isImage ? "15" : "25"} MB.`;
  if (file.size === 0) return "This file is empty.";
  return null;
}
