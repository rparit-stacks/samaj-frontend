/**
 * Background upload queue: compresses images, then uploads with real progress, up to `concurrency` files in
 * parallel. Tasks live outside React so they keep running when the composer closes (e.g. while a post publishes).
 * Reusable by any flow: `const q = new UploadQueue("community"); const t = q.add(file); await t.done`.
 */
import { compressImage } from "@/lib/imageCompress";
import { UploadAbortedError, uploadWithProgress } from "@/lib/uploadWithProgress";

export type UploadStatus = "queued" | "compressing" | "uploading" | "done" | "error" | "cancelled";

export class UploadTask {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
  readonly isVideo: boolean;
  status: UploadStatus = "queued";
  /** 0..1 */
  progress = 0;
  url?: string;
  error?: string;

  private listeners = new Set<() => void>();
  private controller: AbortController | null = null;
  private waiters: { resolve: (url: string) => void; reject: (e: Error) => void }[] = [];

  constructor(id: string, file: File, private readonly queue: UploadQueue) {
    this.id = id;
    this.file = file;
    this.isVideo = file.type.startsWith("video/");
    this.previewUrl = URL.createObjectURL(file);
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Resolves with the public URL, rejects if the upload fails or is cancelled. Safe to call repeatedly. */
  waitForUrl(): Promise<string> {
    if (this.status === "done" && this.url) return Promise.resolve(this.url);
    if (this.status === "error") return Promise.reject(new Error(this.error || "Upload failed"));
    if (this.status === "cancelled") return Promise.reject(new UploadAbortedError());
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  get active(): boolean {
    return this.status === "queued" || this.status === "compressing" || this.status === "uploading";
  }

  cancel(): void {
    if (this.status === "done" || this.status === "cancelled") return;
    this.controller?.abort();
    this.set({ status: "cancelled" });
    this.settle();
    this.queue.pump();
  }

  retry(): void {
    if (this.status !== "error" && this.status !== "cancelled") return;
    this.error = undefined;
    this.progress = 0;
    this.set({ status: "queued" });
    this.queue.pump();
  }

  releasePreview(): void {
    URL.revokeObjectURL(this.previewUrl);
  }

  /** @internal */
  async run(folder: string): Promise<void> {
    this.controller = new AbortController();
    const { signal } = this.controller;
    try {
      let toSend = this.file;
      if (!this.isVideo) {
        this.set({ status: "compressing" });
        toSend = await compressImage(this.file);
        if (signal.aborted) return;
      }
      this.set({ status: "uploading", progress: 0 });
      const res = await uploadWithProgress(`/api/cloud/upload?folder=${encodeURIComponent(folder)}`, toSend, {
        signal,
        onProgress: (f) => this.set({ progress: f }),
      });
      if (this.status === "cancelled") return;
      this.url = res.url;
      this.set({ status: "done", progress: 1 });
    } catch (err) {
      if (this.status === "cancelled" || err instanceof UploadAbortedError) return;
      this.error = err instanceof Error ? err.message : "Upload failed";
      this.set({ status: "error" });
    } finally {
      this.settle();
    }
  }

  private settle() {
    const ws = this.waiters;
    this.waiters = [];
    for (const w of ws) {
      if (this.status === "done" && this.url) w.resolve(this.url);
      else if (this.status === "error") w.reject(new Error(this.error || "Upload failed"));
      else if (this.status === "cancelled") w.reject(new UploadAbortedError());
      else this.waiters.push(w);
    }
  }

  private set(patch: Partial<Pick<UploadTask, "status" | "progress">>) {
    if (patch.status) this.status = patch.status;
    if (patch.progress != null) this.progress = patch.progress;
    this.listeners.forEach((l) => l());
  }
}

export class UploadQueue {
  private tasks: UploadTask[] = [];
  private running = 0;
  private seq = 0;

  constructor(
    private readonly folder: string,
    private readonly concurrency = 3,
  ) {}

  add(file: File): UploadTask {
    const task = new UploadTask(`u${Date.now()}-${this.seq++}`, file, this);
    this.tasks.push(task);
    this.pump();
    return task;
  }

  /** @internal */
  pump(): void {
    for (const t of this.tasks) {
      if (this.running >= this.concurrency) return;
      if (t.status !== "queued") continue;
      this.running++;
      void t.run(this.folder).finally(() => {
        this.running--;
        this.pump();
      });
    }
  }
}
