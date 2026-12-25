import { useLayoutEffect, useRef, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronRight, Loader2, RotateCw, Send } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initialsOf, timeAgo } from "@/components/feeds/utils";
import { matrimonyApi } from "@/lib/api";
import { cn } from "@/lib/utils";

/* ─── chat list ─── */

export function ChatRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading chats">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3">
          <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-3 w-10" />
        </div>
      ))}
    </div>
  );
}

export function ChatListRow({
  conversationId,
  otherProfileId,
  myProfileIds,
}: {
  conversationId: string;
  otherProfileId: string;
  myProfileIds: Set<string>;
}) {
  const { data: p, isLoading } = useQuery({
    queryKey: ["matrimony-profile", otherProfileId],
    queryFn: () => matrimonyApi.getProfile(otherProfileId),
    enabled: !!otherProfileId,
    staleTime: 60_000,
  });
  // Latest message only: gives a real preview, time and unread state without loading the whole thread.
  const { data: last } = useQuery({
    queryKey: ["matrimony-chat-preview", conversationId],
    queryFn: () => matrimonyApi.listMessages(conversationId, { page: 0, size: 1 }),
    staleTime: 15_000,
  });
  const msg = last?.content?.[0];
  const mine = !!msg && myProfileIds.has(msg.senderProfileId);
  const unread = !!msg && !mine && !msg.readAt;
  const name = isLoading ? "" : p?.displayName ?? "Member";

  return (
    <Link
      to={`/matrimony/chats/${conversationId}`}
      className="press-sm flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Avatar className="h-12 w-12 shrink-0">
        {p?.photoUrls?.[0] && <AvatarImage src={p.photoUrls[0]} alt="" className="object-cover" />}
        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
          {isLoading ? "" : initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          {isLoading ? <Skeleton className="h-4 w-28" /> : <p className={cn("truncate text-sm", unread ? "font-bold" : "font-semibold")}>{name}</p>}
          {msg && <span className={cn("shrink-0 text-xs", unread ? "font-semibold text-primary" : "text-muted-foreground")}>{timeAgo(msg.createdAt)}</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={cn("min-w-0 flex-1 truncate text-sm", unread ? "font-medium text-foreground" : "text-muted-foreground")}>
            {msg ? `${mine ? "You: " : ""}${msg.content}` : [p?.city, p?.profession].filter(Boolean).join(", ") || "No messages yet"}
          </p>
          {unread && (
            <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground" aria-label="Unread message">
              New
            </span>
          )}
        </div>
      </div>
      {!unread && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
    </Link>
  );
}

/* ─── thread ─── */

export interface ThreadItem {
  key: string;
  content: string;
  mine: boolean;
  createdAt: string;
  status: "sent" | "sending" | "failed";
  /** For pending items: temp id used to retry / dismiss. */
  tempId?: string;
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(new Date()) - startOf(d)) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: diffDays > 300 ? "numeric" : undefined });
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export function MessageList({
  items,
  onRetry,
  onDismiss,
}: {
  items: ThreadItem[];
  onRetry: (tempId: string) => void;
  onDismiss: (tempId: string) => void;
}) {
  return (
    <ul className="space-y-1.5" aria-live="polite">
      {items.map((m, idx) => {
        const prev = items[idx - 1];
        const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
        const sameSender = prev && prev.mine === m.mine && !newDay;
        return (
          <li key={m.key} className={cn(sameSender ? "" : "pt-2")}>
            {newDay && (
              <div className="mb-3 mt-1 flex justify-center">
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{dayLabel(m.createdAt)}</span>
              </div>
            )}
            <div className={cn("flex flex-col", m.mine ? "items-end" : "items-start")}>
              <div
                className={cn(
                  "max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug",
                  m.mine
                    ? "rounded-br-md bg-primary text-primary-foreground"
                    : "rounded-bl-md border border-border/60 bg-card text-foreground shadow-sm",
                  m.status !== "sent" && "opacity-75",
                  m.status === "failed" && "ring-2 ring-destructive/60",
                )}
              >
                {m.content}
              </div>
              <div className="mt-0.5 flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                {m.status === "sending" ? (
                  <span className="inline-flex items-center gap-1" role="status">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> Sending
                  </span>
                ) : m.status === "failed" ? (
                  <span className="inline-flex items-center gap-2 text-destructive" role="alert">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden /> Not sent
                    <button
                      type="button"
                      onClick={() => m.tempId && onRetry(m.tempId)}
                      className="press inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 font-semibold underline underline-offset-2"
                    >
                      <RotateCw className="h-3 w-3" aria-hidden /> Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => m.tempId && onDismiss(m.tempId)}
                      className="press min-h-[32px] rounded-full px-2 font-medium text-muted-foreground underline underline-offset-2"
                    >
                      Delete
                    </button>
                  </span>
                ) : (
                  <span>{timeLabel(m.createdAt)}</span>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ThreadSkeleton() {
  const rows: { mine: boolean; w: string }[] = [
    { mine: false, w: "w-44" },
    { mine: true, w: "w-56" },
    { mine: false, w: "w-60" },
    { mine: true, w: "w-36" },
    { mine: false, w: "w-48" },
  ];
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading messages">
      {rows.map((r, i) => (
        <div key={i} className={cn("flex", r.mine ? "justify-end" : "justify-start")}>
          <Skeleton className={cn("h-10 rounded-2xl", r.w)} />
        </div>
      ))}
    </div>
  );
}

/* ─── composer ─── */

export function Composer({
  value,
  onChange,
  onSend,
  disabled,
  disabledReason,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled: boolean;
  disabledReason?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Auto-grow up to 4 lines (line height 24px at 16px text).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 24 * 4 + 20)}px`;
  }, [value]);

  const doSend = () => {
    if (!value.trim() || disabled) return;
    onSend();
    ref.current?.focus({ preventScroll: true });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    doSend();
  };

  return (
    <form
      onSubmit={submit}
      className="shrink-0 border-t border-border/70 bg-background/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] backdrop-blur md:pb-3"
    >
      <div className="flex items-end gap-2">
        <textarea
          ref={ref}
          value={value}
          rows={1}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on devices with a hardware keyboard; Shift+Enter adds a line.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) {
              e.preventDefault();
              doSend();
            }
          }}
          placeholder={disabledReason ?? "Write a message"}
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          maxLength={2000}
          disabled={disabledReason !== undefined}
          className="min-h-[48px] min-w-0 flex-1 resize-none rounded-3xl border border-input bg-card px-4 py-3 text-base leading-6 shadow-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <Button
          type="submit"
          size="icon"
          className="press h-12 w-12 shrink-0 rounded-full"
          disabled={disabled || !value.trim()}
          aria-label="Send message"
        >
          <Send className="h-5 w-5" />
        </Button>
      </div>
    </form>
  );
}
