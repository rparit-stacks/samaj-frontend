/**
 * Client-side image compression before upload (canvas). Reusable by any upload flow.
 *
 * - never upscales, longest side <= maxSide (default 1600 px)
 * - EXIF orientation is honoured (createImageBitmap "from-image" / browser default for <img>)
 * - tiny files and non-raster formats (gif, svg) are returned untouched
 * - any failure falls back to the original file, so callers can always upload the result
 */

export interface CompressOptions {
  /** Longest side in px. Default 1600. */
  maxSide?: number;
  /** JPEG quality 0..1. Default 0.8. */
  quality?: number;
  /** Files smaller than this are not touched. Default 300 KB. */
  minBytes?: number;
}

const COMPRESSIBLE = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> decoding */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode failed"));
      img.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

export async function compressImage(file: File, opts: CompressOptions = {}): Promise<File> {
  const maxSide = opts.maxSide ?? 1600;
  const quality = opts.quality ?? 0.8;
  const minBytes = opts.minBytes ?? 300 * 1024;
  try {
    if (!COMPRESSIBLE.has(file.type.toLowerCase()) || file.size < minBytes) return file;
    const dec = await decode(file);
    try {
      const longest = Math.max(dec.width, dec.height);
      if (!longest) return file;
      const scale = Math.min(1, maxSide / longest);
      // Already small in pixels and modest in bytes: re-encoding would not help.
      if (scale === 1 && file.size < 1.2 * 1024 * 1024) return file;
      const w = Math.max(1, Math.round(dec.width * scale));
      const h = Math.max(1, Math.round(dec.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      // JPEG has no alpha: paint white first so transparent PNGs do not turn black.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(dec.source, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, "image/jpeg", quality);
      if (!blob || blob.size === 0 || blob.size >= file.size) return file;
      const base = file.name.replace(/\.[^.]+$/, "") || "photo";
      return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
    } finally {
      dec.close();
    }
  } catch {
    return file;
  }
}
