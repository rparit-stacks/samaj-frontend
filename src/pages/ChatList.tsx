import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { MessageSquare, Plus, RefreshCw, Search, SearchX, UserRound, X } from "lucide-react";
import { chatApi, userApi, type UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAuth } from "@/context/AuthContext";
import { useChatSocket, type ChatWsEvent } from "@/hooks/useChatSocket";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ChatListSkeleton, ConversationRow, MemberRow } from "@/components/chat/ChatListParts";
import { NewChatDialog } from "@/components/chat/NewChatDialog";

export default function ChatList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const { data: conversations, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["chat-conversations"],
    queryFn: () => chatApi.listConversations(),
    refetchInterval: 15000,
  });

  useChatSocket({
    onEvent: (evt: ChatWsEvent) => {
      if (evt.event === "NEW_MESSAGE" || evt.event === "READ_RECEIPT") {
        void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      }
    },
  });

  const filtered = useMemo(() => {
    if (!conversations) return [];
    const q = search.toLowerCase().trim();
    if (!q) return conversations;
    // Match the chat title, any participant, and the last message preview so
    // searching for something you remember saying finds the conversation.
    return conversations.filter(
      (c) =>
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.lastMessagePreview ?? "").toLowerCase().includes(q) ||
        c.participants.some((p) => p.displayName.toLowerCase().includes(q)),
    );
  }, [conversations, search]);

  // When the query matches nobody you already talk to, offer matching members
  // so a new chat can be started without opening the "New chat" sheet.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const inlineMemberSearch = useQuery({
    queryKey: ["users", "search", "chatInline", debouncedSearch],
    queryFn: () => userApi.search(debouncedSearch, { page: 0, size: 10 }),
    enabled: debouncedSearch.length >= 2,
  });

  const existingIds = useMemo(
    () => new Set((conversations ?? []).flatMap((c) => c.participants.map((p) => p.userId))),
    [conversations],
  );
  const memberSuggestions = useMemo(() => {
    if (debouncedSearch.length < 2) return [];
    return (inlineMemberSearch.data?.content ?? []).filter((m) => m.userId !== user?.id && !existingIds.has(m.userId));
  }, [inlineMemberSearch.data, existingIds, user?.id, debouncedSearch]);

  const totalUnread = useMemo(() => (conversations ?? []).reduce((sum, c) => sum + c.unreadCount, 0), [conversations]);

  const startChatWithUser = async (member: UserProfile) => {
    if (member.userId === user?.id) {
      toast.info("You cannot chat with yourself.");
      return;
    }
    setOpeningId(member.userId);
    try {
      const conv = await chatApi.openDirect(member.userId);
      void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      navigate(`/chat/${conv.id}`);
    } catch (e) {
      toast.error(friendlyErrorText(e));
    } finally {
      setOpeningId(null);
    }
  };

  const hasQuery = search.trim().length > 0;
  const nothingToShow = filtered.length === 0 && memberSuggestions.length === 0;

  return (
    <AppLayout
      title="Messages"
      pullToRefresh={async () => {
        await refetch();
      }}
    >
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-8 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
            {totalUnread > 0 && (
              <p className="text-sm text-muted-foreground" role="status">
                {totalUnread} unread
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="press h-11 w-11 rounded-full"
              onClick={() => void refetch()}
              disabled={isRefetching}
              aria-label="Refresh chats"
            >
              <RefreshCw className={isRefetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
            <Button asChild variant="outline" size="icon" className="press h-11 w-11 rounded-full">
              <Link to="/find-members" aria-label="Find members">
                <UserRound className="h-4 w-4" />
              </Link>
            </Button>
            <Button className="press h-12 rounded-full px-5" onClick={() => setDialogOpen(true)}>
              <Plus className="mr-1.5 h-5 w-5" aria-hidden />
              New chat
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search chats and people"
            placeholder="Search chats and people"
            className="pl-10 pr-11"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch("")}
              className="press absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {isLoading ? (
          <ChatListSkeleton />
        ) : isError && !conversations ? (
          <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : nothingToShow ? (
          hasQuery ? (
            <EmptyState
              icon={<SearchX className="h-8 w-8 text-primary" />}
              title="No results found"
              description={inlineMemberSearch.isLoading ? "Searching members..." : "No chats or people match that search."}
              action={{ label: "Clear search", onClick: () => setSearch("") }}
            />
          ) : (
            <EmptyState
              icon={<MessageSquare className="h-8 w-8 text-primary" />}
              title="No conversations yet"
              description="Find a member and send a message to start a chat."
              action={{ label: "New chat", onClick: () => setDialogOpen(true) }}
            />
          )
        ) : (
          <div className="space-y-2">
            {isError && <ErrorState compact error={error} onRetry={() => refetch()} retrying={isRefetching} />}
            <ul className="space-y-2">
              {filtered.map((conv, i) => (
                <li key={conv.id} className="rise-in" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                  <ConversationRow conv={conv} currentUserId={user?.id} />
                </li>
              ))}
            </ul>

            {memberSuggestions.length > 0 && (
              <section aria-label="Other people" className="space-y-2 pt-3">
                <h2 className="px-1 text-sm font-semibold text-muted-foreground">Other people</h2>
                <ul className="space-y-2">
                  {memberSuggestions.map((m) => (
                    <li key={m.userId}>
                      <MemberRow
                        member={m}
                        onPick={(x) => void startChatWithUser(x)}
                        busy={openingId === m.userId}
                        disabled={openingId !== null}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>

      <NewChatDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </AppLayout>
  );
}
