import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ChatListRow, ChatRowsSkeleton } from "@/components/matrimony/view-chat-parts";
import { matrimonyApi } from "@/lib/api";

export default function MatrimonyChats() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const summaryQ = useQuery({
    queryKey: ["matrimony-me"],
    staleTime: 45_000,
    refetchOnWindowFocus: false,
    queryFn: () => matrimonyApi.meSummary(),
  });
  const summary = summaryQ.data;
  const myProfileIds = useMemo(() => new Set((summary?.profiles ?? []).map((p) => p.id)), [summary?.profiles]);

  const convQ = useQuery({
    queryKey: ["matrimony-conversations"],
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    queryFn: () => matrimonyApi.listConversations(),
    enabled: summary?.canBrowse === true,
  });
  const conversations = convQ.data ?? [];

  const refresh = async () => {
    await Promise.all([
      summaryQ.refetch(),
      convQ.refetch(),
      qc.invalidateQueries({ queryKey: ["matrimony-chat-preview"] }),
    ]);
  };

  const loading = summaryQ.isLoading || (summary?.canBrowse === true && convQ.isLoading);

  return (
    <MatrimonyLayout title="Matrimony chats">
      <PullToRefresh onRefresh={refresh} className="h-[calc(100dvh-9rem)] overflow-y-auto md:h-auto md:overflow-visible">
        <div className="mx-auto max-w-2xl space-y-4 p-4 pb-8 md:p-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">Chats</h1>
            <p className="text-sm text-muted-foreground">Private conversations with members you have connected with. Separate from Samaj chat.</p>
          </div>

          {loading ? (
            <ChatRowsSkeleton />
          ) : summaryQ.isError ? (
            <ErrorState error={summaryQ.error} onRetry={() => summaryQ.refetch()} retrying={summaryQ.isRefetching} />
          ) : summary && !summary.canBrowse ? (
            <EmptyState
              icon={<MessageCircle className="h-8 w-8 text-primary" />}
              title="Activate a profile to chat"
              description="Matrimony messaging opens once you have an active matrimony profile."
              action={{ label: "Go to my profiles", onClick: () => navigate("/matrimony/my") }}
            />
          ) : convQ.isError ? (
            <ErrorState error={convQ.error} onRetry={() => convQ.refetch()} retrying={convQ.isRefetching} />
          ) : conversations.length === 0 ? (
            <EmptyState
              icon={<MessageCircle className="h-8 w-8 text-primary" />}
              title="No conversations yet"
              description="Open a profile you have connected with and tap Message to start chatting."
              action={{ label: "Browse profiles", onClick: () => navigate("/matrimony") }}
            />
          ) : (
            <ul className="space-y-2">
              {conversations.map((c, i) => {
                const otherId = myProfileIds.has(c.profileIdLower) ? c.profileIdHigher : c.profileIdLower;
                return (
                  <li key={c.id} className="rise-in" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <ChatListRow conversationId={c.id} otherProfileId={otherId} myProfileIds={myProfileIds} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PullToRefresh>
    </MatrimonyLayout>
  );
}
