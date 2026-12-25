import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCheck, FileText, ImageOff, Loader2, Reply, RotateCw, Trash2, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { initialsOf } from "@/components/feeds/utils";
import type { ChatMessageItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { clockTime, formatBytes, isImageFile } from "./chat-utils";

/** A message that exists only on this device until the server confirms it. */
export interface PendingItem {
  tempId: string;
  kind: "text" | "file";
  content: string;
  file?: File;
  replyToId?: string;
  status: "uploading" | "sending" | "failed";
  createdAt: string;
}

export function ThreadSkeleton() {
  const rows: { mine: boolean; w: string }[] = [
    { mine: false, w: "w-44" },
    { mine: true, w: "w-56" },
    { mine: false, w: "w-60" },
    { mine: true, w: "w-36" },
    { mine: false, w: "w-48" },
    { mine: true, w: "w-52" },
  ];
  return (
    <div className="space-y-3 px-4 py-4" aria-busy="true" aria-label="Loading messages">
      {rows.map((r, i) => (
        <div key={i} className={cn("flex", r.mine ? "justify-end" : "justify-start")}>
          <Skeleton className={cn("h-10 rounded-2xl", r.w)} />
        </div>
      ))}
    </div>
  );
}

export function DaySeparator({ label }: { label: string }) {
  return (
    <div className="mb-3 mt-4 flex justify-center">
      <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{label}</span>
    </div>
  );
}

interface ShellProps {
  mine: boolean;
  isGroup: boolean;
  firstInRun: boolean;
  lastInRun: boolean;
  senderId: string;
  senderName: string;
  senderAvatar?: string | null;
  children: ReactNode;
  below?: ReactNode;
}

/** Row chrome shared by saved and pending messages: avatar gutter, sender name, run spacing. */
function RowShell({ mine, isGroup, firstInRun, lastInRun, senderId, senderName, senderAvatar, children, below }: ShellProps) {
  return (
    <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", firstInRun ? "mt-3" : "mt-0.5")}>
      {!mine && isGroup && (
        <div className="w-8 shrink-0">
          {lastInRun && (
            <Link
              to={`/user/${senderId}`}
              aria-label={`View ${senderName}'s profile`}
              className="press block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={senderAvatar ?? undefined} alt="" className="object-cover" />
                <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">{initialsOf(senderName)}</AvatarFallback>
              </Avatar>
            </Link>
          )}
        </div>
      )}
      <div className={cn("flex min-w-0 max-w-[80%] flex-col", mine ? "items-end" : "items-start")}>
        {!mine && isGroup && firstInRun && (
          <Link to={`/user/${senderId}`} className="mb-0.5 pl-1 text-xs font-semibold text-primary">
            {senderName}
          </Link>
        )}
        {children}
        {below}
      </div>
    </div>
  );
}

const bubbleClass = (mine: boolean, lastInRun: boolean, extra?: string) =>
  cn(
    "relative max-w-full overflow-hidden rounded-2xl",
    mine ? "bg-primary text-primary-foreground" : "border border-border/60 bg-card text-foreground shadow-sm",
    lastInRun && (mine ? "rounded-br-md" : "rounded-bl-md"),
    extra,
  );

function Meta({ time, mine, seen }: { time: string; mine: boolean; seen?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("text-[11px] tabular-nums leading-none", mine ? "text-primary-foreground/75" : "text-muted-foreground")}>{time}</span>
      {mine && (
        <CheckCheck
          className={cn("h-[15px] w-[15px]", seen ? "text-sky-300" : "text-primary-foreground/55")}
          strokeWidth={2.6}
          aria-label={seen ? "Read" : "Delivered"}
        />
      )}
    </span>
  );
}

function ReplySnippet({ mine, reply }: { mine: boolean; reply: NonNullable<ChatMessageItem["replyTo"]> }) {
  return (
    <div
      className={cn(
        "mx-1.5 mt-1.5 rounded-lg border-l-[3px] px-2.5 py-1.5 text-xs",
        mine ? "border-primary-foreground/50 bg-primary-foreground/10 text-primary-foreground/90" : "border-primary/60 bg-muted/70 text-muted-foreground",
      )}
    >
      <p className="font-semibold">{reply.senderDisplayName}</p>
      <p className="truncate">{reply.content || (reply.type !== "TEXT" ? `[${reply.type}]` : "")}</p>
    </div>
  );
}

function ImageAttachment({ url, alt, onOpen }: { url: string; alt: string; onOpen: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!failed) onOpen();
      }}
      aria-label={`Open image ${alt}`}
      className="relative block aspect-[4/3] w-60 max-w-full bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-72"
    >
      {!loaded && !failed && <Skeleton className="absolute inset-0 rounded-none" />}
      {failed ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden />
          Image unavailable
        </span>
      ) : (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn("h-full w-full object-cover transition-opacity duration-200", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
    </button>
  );
}

function FileTile({ mine, href, name, size }: { mine: boolean; href: string; name: string; size?: number | null }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "press m-1.5 flex min-h-[56px] w-60 max-w-[calc(100%-0.75rem)] items-center gap-3 rounded-xl p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-72",
        mine ? "bg-primary-foreground/15" : "bg-muted/60",
      )}
    >
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", mine ? "bg-primary-foreground/20" : "bg-primary/10")}>
        <FileText className={cn("h-5 w-5", mine ? "text-primary-foreground" : "text-primary")} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        {size != null && <span className={cn("block text-xs", mine ? "text-primary-foreground/75" : "text-muted-foreground")}>{formatBytes(size)}</span>}
      </span>
    </a>
  );
}

const actionBtn =
  "press inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/* ─── saved message ─── */

export interface SavedMessageProps {
  msg: ChatMessageItem;
  mine: boolean;
  seen: boolean;
  isGroup: boolean;
  firstInRun: boolean;
  lastInRun: boolean;
  selected: boolean;
  onToggle: () => void;
  onReply: () => void;
  onDelete: () => void;
  onOpenImage: (url: string) => void;
  deleting?: boolean;
}

export function SavedMessage({
  msg, mine, seen, isGroup, firstInRun, lastInRun, selected, onToggle, onReply, onDelete, onOpenImage, deleting,
}: SavedMessageProps) {
  const time = clockTime(msg.createdAt);
  const isImage = !msg.deleted && msg.type === "IMAGE" && !!msg.fileUrl;
  const isFile = !msg.deleted && msg.type === "FILE" && !!msg.fileUrl;
  const caption = isImage && msg.content && msg.content !== msg.fileName ? msg.content : null;

  const onKey = (e: KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onToggle();
    }
  };

  return (
    <RowShell
      mine={mine}
      isGroup={isGroup}
      firstInRun={firstInRun}
      lastInRun={lastInRun}
      senderId={msg.senderId}
      senderName={msg.senderDisplayName}
      senderAvatar={msg.senderAvatarUrl}
      below={
        selected && !msg.deleted ? (
          <div className={cn("mt-1 flex items-center gap-1", mine && "justify-end")}>
            <button type="button" className={cn(actionBtn, "bg-muted text-foreground")} onClick={onReply}>
              <Reply className="h-4 w-4" aria-hidden /> Reply
            </button>
            {mine && (
              <button type="button" className={cn(actionBtn, "bg-destructive/10 text-destructive")} onClick={onDelete} disabled={deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />} Delete
              </button>
            )}
          </div>
        ) : null
      }
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={selected}
        aria-label={msg.deleted ? "Deleted message" : "Message options"}
        onClick={onToggle}
        onKeyDown={onKey}
        className={cn(
          bubbleClass(mine, lastInRun, "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"),
          selected && "ring-2 ring-primary/40",
          msg.deleted && "opacity-70",
        )}
      >
        {msg.replyTo && !msg.deleted && <ReplySnippet mine={mine} reply={msg.replyTo} />}

        {msg.deleted ? (
          <p className="px-3.5 py-2 text-[15px] italic leading-snug">
            This message was deleted
            <span className="inline-block w-[4.5rem]" aria-hidden />
          </p>
        ) : isImage ? (
          <>
            <ImageAttachment url={msg.fileUrl!} alt={msg.fileName ?? "Shared image"} onOpen={() => onOpenImage(msg.fileUrl!)} />
            {caption && <p className="whitespace-pre-wrap break-words px-3.5 pt-2 text-[15px] leading-snug">{caption}</p>}
          </>
        ) : isFile ? (
          <FileTile mine={mine} href={msg.fileUrl!} name={msg.fileName || "File"} size={msg.fileSize} />
        ) : (
          <p className="whitespace-pre-wrap break-words px-3.5 py-2 text-[15px] leading-snug">
            {msg.content}
            <span className="inline-block w-[4.5rem]" aria-hidden />
          </p>
        )}

        {isImage || isFile ? (
          <div className="flex justify-end px-3 pb-1.5 pt-0.5">
            <Meta time={time} mine={mine} seen={seen} />
          </div>
        ) : (
          <div className="absolute bottom-1.5 right-3">
            <Meta time={time} mine={mine} seen={seen} />
          </div>
        )}
      </div>
    </RowShell>
  );
}

/* ─── pending message ─── */

export function PendingMessage({
  item, isGroup, firstInRun, lastInRun, me, onRetry, onRemove,
}: {
  item: PendingItem;
  isGroup: boolean;
  firstInRun: boolean;
  lastInRun: boolean;
  me: { id: string; name: string };
  onRetry: (tempId: string) => void;
  onRemove: (tempId: string) => void;
}) {
  const failed = item.status === "failed";
  const file = item.file;
  const isFileItem = item.kind === "file" && !!file;

  return (
    <RowShell
      mine
      isGroup={isGroup}
      firstInRun={firstInRun}
      lastInRun={lastInRun}
      senderId={me.id}
      senderName={me.name}
      below={
        <div className="mt-1 flex items-center gap-1 px-1 text-xs text-muted-foreground" role={failed ? "alert" : "status"}>
          {failed ? (
            <>
              <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />
              <span className="text-destructive">Not sent</span>
              <button type="button" onClick={() => onRetry(item.tempId)} className={cn(actionBtn, "text-primary")}>
                <RotateCw className="h-4 w-4" aria-hidden /> Retry
              </button>
              <button type="button" onClick={() => onRemove(item.tempId)} className={cn(actionBtn, "text-muted-foreground")}>
                Remove
              </button>
            </>
          ) : item.status === "uploading" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Uploading
              <button type="button" onClick={() => onRemove(item.tempId)} className={cn(actionBtn, "text-muted-foreground")}>
                <X className="h-4 w-4" aria-hidden /> Cancel
              </button>
            </>
          ) : (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Sending
            </>
          )}
        </div>
      }
    >
      <div className={cn(bubbleClass(true, lastInRun, failed ? "ring-2 ring-destructive/60" : "opacity-80"))}>
        {isFileItem ? (
          <div className="m-1.5 flex min-h-[56px] w-60 max-w-[calc(100%-0.75rem)] flex-col justify-center gap-2 rounded-xl bg-primary-foreground/15 p-2.5 sm:w-72">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/20">
                <FileText className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{file!.name}</span>
                <span className="block text-xs text-primary-foreground/75">
                  {isImageFile(file!) ? "Photo" : "File"} · {formatBytes(file!.size)}
                </span>
              </span>
            </div>
            {item.status === "uploading" && (
              <div className="h-1 overflow-hidden rounded-full bg-primary-foreground/25" role="progressbar" aria-label="Uploading">
                <div className="h-full w-full animate-pulse rounded-full bg-primary-foreground" />
              </div>
            )}
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words px-3.5 py-2 text-[15px] leading-snug">{item.content}</p>
        )}
      </div>
    </RowShell>
  );
}
