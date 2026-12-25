import { friendlyError } from "@/lib/errors";

function rawMessage(err: unknown): string {
  const m = (err as { message?: unknown } | null)?.message;
  return typeof m === "string" ? m.trim() : "";
}

function rawStatus(err: unknown): number | undefined {
  const e = err as { status?: unknown; response?: { status?: unknown } } | null;
  const s = e?.status ?? e?.response?.status;
  return typeof s === "number" ? s : undefined;
}

interface FlowErrorOptions {
  /** Shown instead of a generic 401 text, e.g. "Wrong email or password." */
  unauthorizedText?: string;
}

/**
 * Turns a thrown error into one specific sentence for the form alert region.
 * Server-written messages are kept as they are; connection and rate-limit
 * problems get a clear explanation.
 */
export function flowErrorText(err: unknown, fallback: string, opts: FlowErrorOptions = {}): string {
  const raw = rawMessage(err);
  const status = rawStatus(err);
  if (status === 429 || /too many|rate.?limit|try again later/i.test(raw)) {
    return raw && /wait|minute|second|later/i.test(raw) && raw.length <= 140
      ? raw
      : "Too many attempts. Please wait a minute and try again.";
  }
  const f = friendlyError(err);
  if (f.kind === "offline" || f.kind === "timeout" || f.kind === "server") return f.message;
  const technical = /\bat\s+\S+:\d+|exception|undefined|\{|\}|<\/?\w+>/i.test(raw);
  const isGenericAuth = status === 401 && (!raw || /unauthori[sz]ed|token|session/i.test(raw));
  if (isGenericAuth && opts.unauthorizedText) return opts.unauthorizedText;
  if (raw && raw.length <= 160 && !technical) return raw;
  return fallback;
}
