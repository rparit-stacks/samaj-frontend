import { isNetworkError } from "@/lib/api";

export type ErrorKind = "offline" | "timeout" | "auth" | "forbidden" | "notFound" | "server" | "unknown";

export interface FriendlyError {
  kind: ErrorKind;
  title: string;
  message: string;
}

function readStatus(err: unknown): number | undefined {
  const e = err as { status?: unknown; response?: { status?: unknown } } | null;
  const s = e?.status ?? e?.response?.status;
  return typeof s === "number" ? s : undefined;
}

function readMessage(err: unknown): string {
  if (typeof err === "string") return err;
  const m = (err as { message?: unknown } | null)?.message;
  return typeof m === "string" ? m : "";
}

/**
 * Turns any thrown value into a short, human sentence for the UI.
 * Never exposes stack traces or raw server text that looks technical.
 */
export function friendlyError(err: unknown): FriendlyError {
  const raw = readMessage(err).trim();
  const status = readStatus(err);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (offline || isNetworkError(err)) {
    return {
      kind: "offline",
      title: "You're offline",
      message: "Check your internet connection and try again.",
    };
  }
  if (/timeout|timed out|aborted/i.test(raw)) {
    return {
      kind: "timeout",
      title: "That took too long",
      message: "The connection is slow right now. Please try again.",
    };
  }
  if (status === 401 || /unauthori[sz]ed|session expired|please (log|sign) ?in|token/i.test(raw)) {
    return {
      kind: "auth",
      title: "Please sign in again",
      message: "Your session has ended. Sign in to continue.",
    };
  }
  if (status === 403 || /forbidden|not allowed|permission|access denied/i.test(raw)) {
    return {
      kind: "forbidden",
      title: "You don't have access",
      message: "This is not available for your account.",
    };
  }
  if (status === 404 || /not found/i.test(raw)) {
    return {
      kind: "notFound",
      title: "We couldn't find that",
      message: "It may have been removed or the link is no longer valid.",
    };
  }
  if ((status !== undefined && status >= 500) || /internal server|server error|bad gateway|service unavailable/i.test(raw)) {
    return {
      kind: "server",
      title: "Something went wrong on our side",
      message: "We're on it. Please try again in a moment.",
    };
  }
  // Short, readable messages written for users (e.g. validation) are safe to show as-is.
  const readable = raw.length > 0 && raw.length <= 140 && !/\bat\s+\S+:\d+|exception|undefined|\{|\}|<\/?\w+>/i.test(raw);
  return {
    kind: "unknown",
    title: "Something went wrong",
    message: readable ? raw : "Please try again. If it keeps happening, contact support.",
  };
}

/** One-line version for toasts. */
export function friendlyErrorText(err: unknown): string {
  const f = friendlyError(err);
  return f.kind === "unknown" ? f.message : `${f.title}. ${f.message}`;
}
