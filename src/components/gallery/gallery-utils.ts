export function formatAlbumDate(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Splits picked files into usable images and human-readable rejection reasons. */
export function validateImages(files: File[]) {
  const ok: File[] = [];
  const rejected: string[] = [];
  for (const f of files) {
    if (!f.type.startsWith("image/")) rejected.push(`${f.name}: not an image`);
    else if (f.size > MAX_IMAGE_BYTES) rejected.push(`${f.name}: larger than 15 MB`);
    else ok.push(f);
  }
  return { ok, rejected };
}
