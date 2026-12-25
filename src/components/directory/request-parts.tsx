import type React from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Check, Clock, Loader2, MessageCircle, X, XCircle, CheckCircle2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getInitials } from "@/components/directory/directory-parts";
import type { ContactRequestResponse } from "@/lib/api";

export type RequestVariant = "incoming" | "outgoing";

function relativeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatDistanceToNow(d, { addSuffix: true });
}

export function StatusChip({ status }: { status: ContactRequestResponse["status"] }) {
  const cfg =
    status === "APPROVED"
      ? { label: "Approved", Icon: CheckCircle2, cls: "bg-success/10 text-success" }
      : status === "DENIED"
        ? { label: "Declined", Icon: XCircle, cls: "bg-destructive/10 text-destructive" }
        : { label: "Pending", Icon: Clock, cls: "bg-secondary/25 text-secondary-foreground" };
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", cfg.cls)}>
      <cfg.Icon className="h-3.5 w-3.5" aria-hidden />
      {cfg.label}
    </span>
  );
}

export function RequestCard({
  r,
  variant,
  busy,
  onApprove,
  onDecline,
  onStartChat,
  index = 0,
}: {
  r: ContactRequestResponse;
  variant: RequestVariant;
  busy?: boolean;
  onApprove?: (r: ContactRequestResponse) => void;
  onDecline?: (r: ContactRequestResponse) => void;
  onStartChat?: (userId: string) => void;
  index?: number;
}) {
  const name = (variant === "incoming" ? r.requesterName : r.targetName) || "Member";
  const avatarUrl = variant === "incoming" ? r.requesterAvatarUrl : r.targetAvatarUrl;
  const userId = variant === "incoming" ? r.requesterUserId : r.targetUserId;
  const when = relativeDate(r.createdAt);
  const canRespond = variant === "incoming" && r.status === "PENDING" && onApprove && onDecline;

  return (
    <article
      className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      aria-busy={busy}
    >
      <div className="flex items-start gap-3">
        <Link to={`/user/${userId}`} aria-label={`Open ${name}'s profile`} className="press shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar className="h-12 w-12">
            <AvatarImage src={avatarUrl ?? undefined} alt={name} />
            <AvatarFallback className="bg-primary/10 font-semibold text-primary">{getInitials(name)}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link to={`/user/${userId}`} className="min-w-0 truncate text-[15px] font-semibold leading-tight focus-visible:outline-none focus-visible:underline">
              {name}
            </Link>
            <StatusChip status={r.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {variant === "outgoing" ? "You asked" : "Asked you"}
            {when && ` \u2022 ${when}`}
          </p>
        </div>
      </div>

      {r.message?.trim() && (
        <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-sm leading-relaxed text-foreground/90">{r.message}</p>
      )}

      {variant === "outgoing" && r.status === "PENDING" && (
        <p className="mt-3 text-sm text-muted-foreground">Waiting for {name} to respond.</p>
      )}

      {(canRespond || (r.status === "APPROVED" && onStartChat)) && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {canRespond && (
            <>
              <Button type="button" className="press min-h-11 flex-1 gap-2" disabled={busy} onClick={() => onApprove(r)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Approve
              </Button>
              <Button type="button" variant="outline" className="press min-h-11 flex-1 gap-2" disabled={busy} onClick={() => onDecline(r)}>
                <X className="h-4 w-4" />
                Decline
              </Button>
            </>
          )}
          {r.status === "APPROVED" && onStartChat && (
            <Button type="button" variant="outline" className="press min-h-11 flex-1 gap-2" onClick={() => onStartChat(userId)}>
              <MessageCircle className="h-4 w-4" />
              Chat
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function RequestsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading requests">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="flex justify-between gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <Skeleton className="h-3.5 w-1/3" />
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-11 flex-1 rounded-md" />
            <Skeleton className="h-11 flex-1 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}
