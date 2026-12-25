import { Link } from "react-router-dom";
import { Loader2, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { initialsOf } from "@/components/feeds/utils";
import type { ChatConversationItem, UserProfile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { listTime, otherParticipantOf } from "./chat-utils";

export function ChatListSkeleton({ rows = 6 }: { rows?: number }) {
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

const rowBase =
  "press-sm flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ConversationRow({ conv, currentUserId }: { conv: ChatConversationItem; currentUserId?: string }) {
  const isGroup = conv.type === "GROUP";
  const other = otherParticipantOf(conv.participants, currentUserId);
  const name = conv.name ?? other?.displayName ?? "Chat";
  const unread = conv.unreadCount > 0;

  return (
    <Link to={`/chat/${conv.id}`} className={rowBase} aria-label={`${name}${unread ? `, ${conv.unreadCount} unread` : ""}`}>
      <Avatar className="h-12 w-12 shrink-0">
        <AvatarImage src={conv.avatarUrl ?? other?.avatarUrl ?? undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
          {isGroup ? <Users className="h-5 w-5" aria-hidden /> : initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn("truncate text-[15px]", unread ? "font-bold" : "font-semibold")}>{name}</p>
          <span className={cn("shrink-0 text-xs", unread ? "font-semibold text-primary" : "text-muted-foreground")}>
            {listTime(conv.lastMessageAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className={cn("min-w-0 flex-1 truncate text-sm", unread ? "font-medium text-foreground" : "text-muted-foreground")}>
            {conv.lastMessagePreview || "No messages yet"}
          </p>
          {unread && (
            <span
              className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground"
              aria-hidden
            >
              {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

/** A member who is not in the conversation list yet; tapping starts a chat. */
export function MemberRow({
  member,
  onPick,
  busy,
  disabled,
  subtitleFallback = "Tap to start a chat",
}: {
  member: UserProfile;
  onPick: (m: UserProfile) => void;
  busy?: boolean;
  disabled?: boolean;
  subtitleFallback?: string;
}) {
  const name = member.fullName || "Member";
  return (
    <button
      type="button"
      onClick={() => onPick(member)}
      disabled={disabled}
      className={cn(rowBase, "disabled:opacity-60")}
    >
      <Avatar className="h-12 w-12 shrink-0">
        <AvatarImage src={member.avatarUrl ?? undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initialsOf(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{name}</p>
        <p className="truncate text-sm text-muted-foreground">{member.profileKey ? `@${member.profileKey}` : subtitleFallback}</p>
      </div>
      {busy && <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-label="Opening chat" />}
    </button>
  );
}
