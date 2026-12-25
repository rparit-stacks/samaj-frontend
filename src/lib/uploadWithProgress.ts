/**
 * Multipart upload with REAL progress (XMLHttpRequest; fetch cannot report upload progress).
 * Mirrors the auth behaviour of the shared uploadFile helper in api.ts: same headers, one refresh-and-retry on 401.
 * Reusable by any upload flow.
 */
import { NetworkError, getUploadTransportContext, refreshSessionDetailed } from "@/lib/api";

export interface UploadResult {
  url: string;
  provider: string;
}

export interface UploadOptions {
  /** Called with 0..1 as bytes leave the device. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export class UploadAbortedError extends Error {
  constructor() {
    super("Upload cancelled");
    this.name = "UploadAbortedError";
  }
}

function sendOnce(path: string, file: File | Blob, fileName: string, opts: UploadOptions): Promise<{ status: number; body: unknown }> {
  const { apiBase, authHeader } = getUploadTransportContext();
  const base = apiBase || (typeof window !== "undefined" ? window.location.origin : "");
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) {
      reject(new UploadAbortedError());
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}${path}`);
    for (const [k, v] of Object.entries(authHeader)) xhr.setRequestHeader(k, v);
    xhr.responseType = "text";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) opts.onProgress?.(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => {
      let body: unknown = {};
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        body = {};
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new NetworkError());
    xhr.ontimeout = () => reject(new NetworkError());
    xhr.onabort = () => reject(new UploadAbortedError());
    const onAbort = () => xhr.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    xhr.onloadend = () => opts.signal?.removeEventListener("abort", onAbort);
    const form = new FormData();
    form.append("file", file, fileName);
    xhr.send(form);
  });
}

export async function uploadWithProgress(path: string, file: File, opts: UploadOptions = {}): Promise<UploadResult> {
  let res = await sendOnce(path, file, file.name, opts);
  if (res.status === 401) {
    const outcome = await refreshSessionDetailed();
    if (outcome === "ok") {
      opts.onProgress?.(0);
      res = await sendOnce(path, file, file.name, opts);
    } else if (outcome === "offline") {
      throw new NetworkError();
    } else {
      throw new Error("Your session has expired. Please sign in again.");
    }
  }
  const data = res.body as Partial<UploadResult> & { error?: string; message?: string };
  if (res.status < 200 || res.status >= 300) {
    throw new Error(data.error || data.message || "Upload failed");
  }
  if (!data.url) throw new Error("Upload succeeded but no URL returned");
  opts.onProgress?.(1);
  return { url: data.url, provider: data.provider ?? "UNKNOWN" };
}
