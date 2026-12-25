import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { friendlyErrorText } from "@/lib/errors";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chatApi, cloudApi, userApi, type ChatConversationItem, type ChatMessageItem } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useChatSocket, type ChatWsEvent } from "@/hooks/useChatSocket";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/ui/error-state";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { initialsOf } from "@/components/feeds/utils";
import { dayLabel } from "@/components/matrimony/view-chat-parts";
import { ChatDetailsSheet } from "@/components/chat/ChatDetailsSheet";
import { Composer, ReplyBar } from "@/components/chat/Composer";
import { DaySeparator, PendingMessage, SavedMessage, ThreadSkeleton, type PendingItem } from "@/components/chat/MessageParts";
import { dayKeyOf, isImageFile, otherParticipantOf, validateAttachment } from "@/components/chat/chat-utils";
import { ArrowDown, ArrowLeft, Loader2, MessageCircle, MoreVertical, UserCircle, Users, MessageSquareOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";

/** WhatsApp-style: double tick = every other participant's lastReadAt >= message time */
function messageSeenByOthers(
  msg: ChatMessageItem,
  isMine: boolean,
  conv: ChatConversationItem | undefined,
  viewerId: string | undefined,
): boolean {
  if (!isMine || !conv || !viewerId) return false;
  const others = conv.participants.filter((p) => p.userId !== viewerId);
  if (others.length === 0) return false;
  const msgT = new Date(msg.createdAt).getTime();
  return others.every((p) => !!p.lastReadAt && new Date(p.lastReadAt).getTime() >= msgT);
}

function TypingDots() {
  return (
    <span className="inline-flex h-3 items-center gap-0.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="inline-block h-1 w-1 animate-bounce rounded-full bg-primary"
          style={{ animationDelay: `${i * 160}ms`, animationDuration: "0.9s" }}
        />
      ))}
    </span>
  );
}

type Row =
  | { key: string; kind: "saved"; msg: ChatMessageItem; senderId: string; createdAt: string }
  | { key: string; kind: "pending"; item: PendingItem; senderId: string; createdAt: string };

export default function ChatThread() {
  const { confirm, confirmDialog } = useConfirm();
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuth();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const initialScrollDone = useRef(false);
  const prevScrollHeight = useRef<number | null>(null);
  const cancelledRef = useRef<Set<string>>(new Set());
  const keyboardInset = useKeyboardInset();

  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const lastTypingSentRef = useRef(0);

  // New conversation: drop anything that belonged to the previous one.
  useEffect(() => {
    setPending([]);
    setReplyTo(null);
    setSelectedId(null);
    setUnseen(0);
    setText("");
    stickToBottom.current = true;
    initialScrollDone.current = false;
  }, [conversationId]);

  const convQ = useQuery({
    queryKey: ["chat-conversations"],
    queryFn: () => chatApi.listConversations(),
    select: (list) => list.find((c) => c.id === conversationId),
  });
  const convInfo = convQ.data;

  const { data: myProfile } = useQuery({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: !!user,
  });
  const myName =
    myProfile?.fullName || convInfo?.participants.find((p) => p.userId === user?.id)?.displayName || "You";

  const {
    data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, error, refetch, isRefetching,
  } = useInfiniteQuery({
    queryKey: ["chat-messages", conversationId],
    queryFn: ({ pageParam }) => chatApi.listMessages(conversationId!, { page: pageParam as number, size: 50 }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.number < last.totalPages - 1 ? last.number + 1 : undefined),
    enabled: !!conversationId,
    refetchInterval: false,
  });

  const allMessages = useMemo(() => (data ? data.pages.flatMap((p) => p.content).reverse() : []), [data]);

  const rows: Row[] = useMemo(() => {
    const saved: Row[] = allMessages.map((m) => ({ key: m.id, kind: "saved", msg: m, senderId: m.senderId, createdAt: m.createdAt }));
    const local: Row[] = pending.map((p) => ({ key: p.tempId, kind: "pending", item: p, senderId: user?.id ?? "me", createdAt: p.createdAt }));
    return [...saved, ...local];
  }, [allMessages, pending, user?.id]);

  const imageUrls = useMemo(
    () => allMessages.filter((m) => !m.deleted && m.type === "IMAGE" && m.fileUrl).map((m) => m.fileUrl!),
    [allMessages],
  );

  const addToCache = useCallback(
    (convId: string, msg: ChatMessageItem) => {
      qc.setQueryData(["chat-messages", convId], (old: any) => {
        if (!old) return old;
        const firstPage = old.pages[0];
        if (firstPage.content.some((m: ChatMessageItem) => m.id === msg.id)) return old;
        return {
          ...old,
          pages: [
            { ...firstPage, content: [msg, ...firstPage.content], totalElements: firstPage.totalElements + 1 },
            ...old.pages.slice(1),
          ],
        };
      });
    },
    [qc],
  );

  const { sendTyping } = useChatSocket({
    onEvent: useCallback(
      (evt: ChatWsEvent) => {
        if (evt.event === "NEW_MESSAGE" && evt.message.conversationId === conversationId) {
          addToCache(conversationId!, evt.message);
          void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
          if (evt.message.senderId !== user?.id) {
            void chatApi.markRead(conversationId!).catch((e) => console.warn("markRead failed", e));
          }
        }
        if (evt.event === "TYPING" && evt.conversationId === conversationId && evt.userId !== user?.id) {
          setTypingUsers((prev) => {
            const next = new Map(prev);
            const old = next.get(evt.userId);
            if (old) clearTimeout(old);
            next.set(
              evt.userId,
              setTimeout(() => {
                setTypingUsers((p) => {
                  const n = new Map(p);
                  n.delete(evt.userId);
                  return n;
                });
              }, 3000),
            );
            return next;
          });
        }
        if (evt.event === "READ_RECEIPT" && evt.conversationId === conversationId) {
          qc.setQueryData(["chat-conversations"], (old: ChatConversationItem[] | undefined) => {
            if (!old) return old;
            return old.map((c) =>
              c.id !== evt.conversationId
                ? c
                : { ...c, participants: c.participants.map((p) => (p.userId === evt.userId ? { ...p, lastReadAt: evt.readAt } : p)) },
            );
          });
        }
      },
      [conversationId, qc, user?.id, addToCache],
    ),
  });

  useEffect(() => {
    if (conversationId) void chatApi.markRead(conversationId).catch((e) => console.warn("markRead failed", e));
  }, [conversationId]);

  /* ─── scrolling ─── */

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const lastRow = rows[rows.length - 1];
  const lastKey = lastRow?.key;
  const lastIsMine = lastRow ? lastRow.senderId === user?.id : false;
  useEffect(() => {
    if (!lastKey) return;
    if (!initialScrollDone.current) {
      initialScrollDone.current = true;
      scrollToBottom(false);
      return;
    }
    if (stickToBottom.current) scrollToBottom(true);
    else if (!lastIsMine) setUnseen((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);

  // After "Load older" prepends messages, keep the reader where they were.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (el && prevScrollHeight.current != null) {
      el.scrollTop += el.scrollHeight - prevScrollHeight.current;
      prevScrollHeight.current = null;
    }
  }, [data?.pages.length]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const away = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = away < 80;
    setShowJump(away > 240);
    if (away < 80) setUnseen(0);
  };

  const loadOlder = () => {
    prevScrollHeight.current = scrollerRef.current?.scrollHeight ?? null;
    void fetchNextPage();
  };

  /* ─── sending ─── */

  const patchPending = (tempId: string, status: PendingItem["status"]) =>
    setPending((list) => list.map((p) => (p.tempId === tempId ? { ...p, status } : p)));

  const deliver = useCallback(
    async (item: PendingItem) => {
      const convId = conversationId;
      if (!convId) return;
      try {
        let body: Parameters<typeof chatApi.sendMessage>[1];
        if (item.kind === "file" && item.file) {
          const file = item.file;
          patchPending(item.tempId, "uploading");
          const res = await cloudApi.uploadDocument(file);
          if (cancelledRef.current.has(item.tempId)) return;
          patchPending(item.tempId, "sending");
          body = {
            type: isImageFile(file) ? "IMAGE" : "FILE",
            fileUrl: res.url,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type,
            content: file.name,
            replyToId: item.replyToId,
          };
        } else {
          patchPending(item.tempId, "sending");
          body = { content: item.content, type: "TEXT", replyToId: item.replyToId };
        }
        const msg = await chatApi.sendMessage(convId, body);
        addToCache(convId, msg);
        setPending((list) => list.filter((p) => p.tempId !== item.tempId));
        void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      } catch (err) {
        if (cancelledRef.current.has(item.tempId)) return;
        patchPending(item.tempId, "failed");
        toast.error(friendlyErrorText(err));
      }
    },
    [conversationId, qc, addToCache],
  );

  const enqueue = (partial: Pick<PendingItem, "kind" | "content" | "file">) => {
    const item: PendingItem = {
      ...partial,
      tempId: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      replyToId: replyTo?.id,
      status: partial.kind === "file" ? "uploading" : "sending",
      createdAt: new Date().toISOString(),
    };
    setPending((list) => [...list, item]);
    setReplyTo(null);
    stickToBottom.current = true;
    void deliver(item);
  };

  const handleSendText = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    enqueue({ kind: "text", content: trimmed });
  };

  const handlePickFile = (file: File) => {
    const problem = validateAttachment(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    enqueue({ kind: "file", content: file.name, file });
  };

  const retry = (tempId: string) => {
    const item = pending.find((p) => p.tempId === tempId);
    if (!item) return;
    cancelledRef.current.delete(tempId);
    void deliver({ ...item, status: item.kind === "file" ? "uploading" : "sending" });
  };

  const removePending = (tempId: string) => {
    cancelledRef.current.add(tempId);
    setPending((list) => list.filter((p) => p.tempId !== tempId));
  };

  const deleteMutation = useMutation({
    mutationFn: (messageId: string) => chatApi.deleteMessage(messageId),
    onSuccess: () => {
      setSelectedId(null);
      void qc.invalidateQueries({ queryKey: ["chat-messages", conversationId] });
      void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const confirmDelete = async (id: string) => {
    const ok = await confirm({
      title: "Delete this message?",
      description: "It will be removed for everyone in this chat.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(id);
  };

  const sendTypingThrottled = useCallback(() => {
    if (!conversationId) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1600) return;
    lastTypingSentRef.current = now;
    sendTyping(conversationId);
  }, [conversationId, sendTyping]);

  /* ─── header data ─── */

  const isGroup = convInfo?.type === "GROUP";
  const otherParticipant = convInfo ? otherParticipantOf(convInfo.participants, user?.id) : undefined;
  const convName = convInfo?.name ?? otherParticipant?.displayName ?? "Chat";
  const headerAvatar = convInfo?.avatarUrl ?? otherParticipant?.avatarUrl ?? undefined;

  const typingLabel = useMemo(() => {
    if (typingUsers.size === 0 || !convInfo) return null;
    const names = [...typingUsers.keys()].map((uid) => convInfo.participants.find((p) => p.userId === uid)?.displayName ?? "Someone");
    return names.length === 1 ? `${names[0]} is typing` : `${names.length} people are typing`;
  }, [typingUsers, convInfo]);

  const convMissing = convQ.isSuccess && !convInfo && !convQ.isFetching;
  const hasMessages = rows.length > 0;
  const deletingId = deleteMutation.isPending ? deleteMutation.variables : undefined;

  const iconBtn =
    "press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      {confirmDialog}

      <header className="z-10 flex shrink-0 items-center gap-1 border-b border-border/70 bg-background px-2 py-2 pt-safe-top">
        <Link to="/chat" aria-label="Back to chats" className={iconBtn}>
          <ArrowLeft className="h-5 w-5" />
        </Link>

        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          disabled={!convInfo}
          aria-label={`${convName}, open chat details`}
          className="press-sm flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-xl py-1 pl-1 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarImage src={headerAvatar} alt="" className="object-cover" />
            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
              {isGroup ? <Users className="h-5 w-5" aria-hidden /> : initialsOf(convName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight">{convName}</p>
            {typingLabel ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-primary" role="status">
                <TypingDots />
                <span className="truncate">{typingLabel}</span>
              </p>
            ) : isGroup && convInfo ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{convInfo.participants.length} members</p>
            ) : null}
          </div>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={iconBtn} aria-label="Chat options">
              <MoreVertical className="h-5 w-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem className="min-h-[44px]" onSelect={() => setDetailsOpen(true)} disabled={!convInfo}>
              <UserCircle className="mr-2 h-4 w-4" />
              Chat details & people
            </DropdownMenuItem>
            {convInfo?.type === "DIRECT" && otherParticipant && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="min-h-[44px]">
                  <Link to={`/user/${otherParticipant.userId}`} className="cursor-pointer">
                    Open profile
                  </Link>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <ChatDetailsSheet open={detailsOpen} onOpenChange={setDetailsOpen} conv={convInfo} name={convName} avatarUrl={headerAvatar} />

      <div className="relative min-h-0 flex-1 bg-muted/20">
        <div ref={scrollerRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
          {convMissing ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <MessageSquareOff className="h-7 w-7" aria-hidden />
              </span>
              <p className="text-base font-semibold">Conversation not found</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                It may have been removed, or you may not be a participant in this chat.
              </p>
              <Button asChild className="press h-12 rounded-full px-6">
                <Link to="/chat">Back to messages</Link>
              </Button>
            </div>
          ) : isLoading ? (
            <ThreadSkeleton />
          ) : isError && !data ? (
            <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
          ) : (
            <>
              {hasNextPage && (
                <div className="flex justify-center pb-2">
                  <Button variant="outline" className="press h-11 rounded-full px-5" onClick={loadOlder} disabled={isFetchingNextPage}>
                    {isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                    Load older messages
                  </Button>
                </div>
              )}

              {!hasMessages ? (
                <div className="flex h-full min-h-[50dvh] flex-col items-center justify-center gap-3 px-6 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <MessageCircle className="h-7 w-7" aria-hidden />
                  </span>
                  <p className="text-base font-semibold">Start the conversation</p>
                  <p className="max-w-xs text-sm text-muted-foreground">
                    Say hello{!isGroup && otherParticipant ? ` to ${otherParticipant.displayName}` : ""}. Keep it respectful and genuine.
                  </p>
                </div>
              ) : (
                <div aria-live="polite">
                  {rows.map((row, idx) => {
                    const prev = rows[idx - 1];
                    const next = rows[idx + 1];
                    const newDay = !prev || dayKeyOf(prev.createdAt) !== dayKeyOf(row.createdAt);
                    const nextNewDay = !!next && dayKeyOf(next.createdAt) !== dayKeyOf(row.createdAt);
                    const firstInRun = newDay || prev.senderId !== row.senderId;
                    const lastInRun = !next || nextNewDay || next.senderId !== row.senderId;
                    return (
                      <div key={row.key}>
                        {newDay && <DaySeparator label={dayLabel(row.createdAt)} />}
                        {row.kind === "saved" ? (
                          <SavedMessage
                            msg={row.msg}
                            mine={row.msg.senderId === user?.id}
                            seen={messageSeenByOthers(row.msg, row.msg.senderId === user?.id, convInfo, user?.id)}
                            isGroup={isGroup}
                            firstInRun={firstInRun}
                            lastInRun={lastInRun}
                            selected={selectedId === row.msg.id}
                            onToggle={() => setSelectedId((id) => (id === row.msg.id ? null : row.msg.id))}
                            onReply={() => {
                              setReplyTo(row.msg);
                              setSelectedId(null);
                              inputRef.current?.focus();
                            }}
                            onDelete={() => void confirmDelete(row.msg.id)}
                            onOpenImage={(url) => setLightboxUrl(url)}
                            deleting={deletingId === row.msg.id}
                          />
                        ) : (
                          <PendingMessage
                            item={row.item}
                            isGroup={isGroup}
                            firstInRun={firstInRun}
                            lastInRun={lastInRun}
                            me={{ id: user?.id ?? "me", name: myName }}
                            onRetry={retry}
                            onRemove={removePending}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {unseen > 0 ? (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="press absolute bottom-3 left-1/2 flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowDown className="h-4 w-4" aria-hidden />
            {unseen === 1 ? "1 new message" : `${unseen} new messages`}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Scroll to latest message"
            tabIndex={showJump ? 0 : -1}
            className={cn(
              "press absolute bottom-3 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              showJump ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
            )}
          >
            <ArrowDown className="h-5 w-5" />
          </button>
        )}
      </div>

      {replyTo && <ReplyBar reply={replyTo} onCancel={() => setReplyTo(null)} />}

      <Composer
        value={text}
        onChange={setText}
        onSend={handleSendText}
        onTyping={sendTypingThrottled}
        onPickFile={handlePickFile}
        disabled={convMissing || (isError && !data)}
        bottomSafe={keyboardInset === 0}
        inputRef={inputRef}
      />

      <ImageLightbox
        open={lightboxUrl !== null}
        onOpenChange={(open) => {
          if (!open) setLightboxUrl(null);
        }}
        media={imageUrls.map((url) => ({ url, type: "IMAGE" as const }))}
        initialIndex={Math.max(0, lightboxUrl ? imageUrls.indexOf(lightboxUrl) : 0)}
      />
    </div>
  );
}
