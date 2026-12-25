import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ChevronLeft, MessageCircle } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Composer, MessageList, ThreadSkeleton, type ThreadItem } from "@/components/matrimony/view-chat-parts";
import { initialsOf } from "@/components/feeds/utils";
import { matrimonyApi, type MatrimonyChatMessage, type Paginated } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface PendingMessage {
  tempId: string;
  content: string;
  createdAt: string;
  status: "sending" | "failed";
}

export default function MatrimonyChatThread() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [showJump, setShowJump] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const { data: summary } = useQuery({
    queryKey: ["matrimony-me"],
    staleTime: 45_000,
    refetchOnWindowFocus: false,
    queryFn: () => matrimonyApi.meSummary(),
  });

  const myProfileIds = useMemo(() => new Set((summary?.profiles ?? []).map((p) => p.id)), [summary?.profiles]);
  const activeFromId = summary?.profiles.find((p) => p.status === "ACTIVE")?.id ?? "";

  const { data: conversations, isLoading: convLoading } = useQuery({
    queryKey: ["matrimony-conversations"],
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    queryFn: () => matrimonyApi.listConversations(),
    enabled: !!conversationId,
  });

  const conv = conversations?.find((c) => c.id === conversationId);
  const otherProfileId = conv
    ? myProfileIds.has(conv.profileIdLower)
      ? conv.profileIdHigher
      : conv.profileIdLower
    : "";

  const { data: otherProfile } = useQuery({
    queryKey: ["matrimony-profile", otherProfileId],
    queryFn: () => matrimonyApi.getProfile(otherProfileId),
    enabled: !!otherProfileId,
  });

  const {
    data: page,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["matrimony-messages", conversationId],
    queryFn: () => matrimonyApi.listMessages(conversationId!, { page: 0, size: 100 }),
    enabled: !!conversationId,
  });

  const items: ThreadItem[] = useMemo(() => {
    const saved: ThreadItem[] = [...(page?.content ?? [])].reverse().map((m) => ({
      key: m.id,
      content: m.content,
      mine: myProfileIds.has(m.senderProfileId),
      createdAt: m.createdAt,
      status: "sent",
    }));
    const local: ThreadItem[] = pending.map((p) => ({
      key: p.tempId,
      tempId: p.tempId,
      content: p.content,
      mine: true,
      createdAt: p.createdAt,
      status: p.status,
    }));
    return [...saved, ...local];
  }, [page?.content, pending, myProfileIds]);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  // Follow new messages when the reader is already at the bottom (or just sent one).
  const lastKey = items[items.length - 1]?.key;
  useEffect(() => {
    if (stickToBottom.current) scrollToBottom(items.length > 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey, scrollToBottom]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const away = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = away < 80;
    setShowJump(away > 240);
  };

  const sendMutation = useMutation({
    mutationFn: (v: { tempId: string; content: string }) =>
      matrimonyApi.sendMessage(conversationId!, { senderProfileId: activeFromId, content: v.content }),
    onSuccess: (msg, v) => {
      // Swap the optimistic bubble for the saved message without waiting for a refetch (no flicker).
      qc.setQueryData<Paginated<MatrimonyChatMessage>>(["matrimony-messages", conversationId], (old) =>
        old && !old.content.some((m) => m.id === msg.id) ? { ...old, content: [msg, ...old.content] } : old,
      );
      setPending((list) => list.filter((p) => p.tempId !== v.tempId));
      void qc.invalidateQueries({ queryKey: ["matrimony-messages", conversationId] });
      void qc.invalidateQueries({ queryKey: ["matrimony-chat-preview", conversationId] });
    },
    onError: (err, v) => {
      setPending((list) => list.map((p) => (p.tempId === v.tempId ? { ...p, status: "failed" } : p)));
      toast({ title: "Message not sent", description: friendlyErrorText(err), variant: "destructive" });
    },
  });

  const send = () => {
    const content = text.trim();
    if (!content || !activeFromId || !conversationId) return;
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setPending((list) => [...list, { tempId, content, createdAt: new Date().toISOString(), status: "sending" }]);
    setText("");
    stickToBottom.current = true;
    sendMutation.mutate({ tempId, content });
  };

  const retry = (tempId: string) => {
    const item = pending.find((p) => p.tempId === tempId);
    if (!item) return;
    setPending((list) => list.map((p) => (p.tempId === tempId ? { ...p, status: "sending" } : p)));
    sendMutation.mutate({ tempId, content: item.content });
  };

  const dismiss = (tempId: string) => setPending((list) => list.filter((p) => p.tempId !== tempId));

  if (!conversationId) return null;

  const convMissing = !convLoading && !!conversations && !conv;
  const name = otherProfile?.displayName;

  return (
    <MatrimonyLayout title={name ?? "Chat"}>
      {/* Full-screen on phones (covers the bottom nav so the input sits right above the keyboard). */}
      <div className="fixed inset-x-0 bottom-0 top-16 z-[60] flex flex-col bg-background md:static md:z-auto md:mx-auto md:h-[calc(100dvh-1.5rem)] md:max-w-2xl md:border-x md:border-border/60">
        <div className="flex shrink-0 items-center gap-2 border-b border-border/70 bg-background px-2 py-2">
          <Button asChild variant="ghost" size="icon" className="press h-11 w-11 shrink-0 rounded-full">
            <Link to="/matrimony/chats" aria-label="Back to chats">
              <ChevronLeft className="h-5 w-5" />
            </Link>
          </Button>
          <Link
            to={otherProfileId ? `/matrimony/${otherProfileId}` : "#"}
            className="press-sm flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={name ? `View ${name}'s profile` : "View profile"}
          >
            <Avatar className="h-10 w-10 shrink-0">
              {otherProfile?.photoUrls?.[0] && <AvatarImage src={otherProfile.photoUrls[0]} alt="" className="object-cover" />}
              <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{name ? initialsOf(name) : ""}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name ?? "Loading"}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[otherProfile?.profession, otherProfile?.city].filter(Boolean).join(", ") || "Matrimony chat"}
              </p>
            </div>
          </Link>
        </div>

        <div className="relative min-h-0 flex-1">
          <div ref={scrollerRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-4 py-4">
            {isLoading || convLoading ? (
              <ThreadSkeleton />
            ) : isError ? (
              <ErrorState compact error={error} onRetry={() => refetch()} retrying={isRefetching} />
            ) : convMissing ? (
              <ErrorState
                compact
                title="Conversation not found"
                message="It may have been removed. Go back to your chats to pick another."
              />
            ) : items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <MessageCircle className="h-7 w-7" aria-hidden />
                </span>
                <p className="text-base font-semibold">Start the conversation</p>
                <p className="max-w-xs text-sm text-muted-foreground">
                  Say hello{name ? ` to ${name}` : ""}. Keep it respectful and genuine.
                </p>
              </div>
            ) : (
              <MessageList items={items} onRetry={retry} onDismiss={dismiss} />
            )}
          </div>

          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Scroll to latest message"
            className={cn(
              "press absolute bottom-3 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-all duration-200",
              showJump ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
            )}
            tabIndex={showJump ? 0 : -1}
          >
            <ArrowDown className="h-5 w-5" />
          </button>
        </div>

        <Composer
          value={text}
          onChange={setText}
          onSend={send}
          disabled={!activeFromId || convMissing}
          disabledReason={summary && !activeFromId ? "Activate a profile to send messages" : undefined}
        />
      </div>
    </MatrimonyLayout>
  );
}
