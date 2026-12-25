import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { RequestCard, RequestsSkeleton, type RequestVariant } from "@/components/directory/request-parts";
import { userApi, chatApi, type ContactRequestResponse } from "@/lib/api";

const KEYS = {
  incoming: ["contactRequests", "incoming"],
  outgoing: ["contactRequests", "outgoing"],
} as const;

export default function ContactRequests() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const [tab, setTab] = useState<RequestVariant>("incoming");
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const setBusy = (id: string, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const incomingQ = useQuery({
    queryKey: KEYS.incoming,
    queryFn: () => userApi.getContactRequestsIncoming(),
  });
  const outgoingQ = useQuery({
    queryKey: KEYS.outgoing,
    queryFn: () => userApi.getContactRequestsOutgoing(),
  });
  const incoming = incomingQ.data ?? [];
  const outgoing = outgoingQ.data ?? [];

  const setRowStatus = (id: string, status: ContactRequestResponse["status"]) =>
    queryClient.setQueryData<ContactRequestResponse[]>(KEYS.incoming, (old) =>
      (old ?? []).map((r) => (r.id === id ? { ...r, status } : r)),
    );

  const respondMutation = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => userApi.respondContactRequest(id, approve),
    // Optimistic per-row update; only this row is rolled back on failure.
    onMutate: ({ id, approve }) => {
      const previous = incoming.find((r) => r.id === id)?.status ?? "PENDING";
      setBusy(id, true);
      setRowStatus(id, approve ? "APPROVED" : "DENIED");
      return { previous };
    },
    onSuccess: (_, { approve }) => {
      void queryClient.invalidateQueries({ queryKey: ["contactRequests"] });
      void queryClient.invalidateQueries({ queryKey: ["directory"] });
      void queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
      toast({
        title: approve ? "Request approved" : "Request declined",
        description: approve ? "They can now see your contact details." : "They will not see your contact details.",
      });
    },
    onError: (err, { id }, ctx) => {
      setRowStatus(id, ctx?.previous ?? "PENDING");
      toast({ title: "Could not update the request", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: (_d, _e, { id }) => setBusy(id, false),
  });

  const handleDecline = async (r: ContactRequestResponse) => {
    const ok = await confirm({
      title: "Decline this request?",
      description: `${r.requesterName || "This member"} will not be able to see your contact details.`,
      confirmLabel: "Decline",
      destructive: true,
    });
    if (ok) respondMutation.mutate({ id: r.id, approve: false });
  };

  const handleStartChat = async (otherUserId: string) => {
    try {
      const conv = await chatApi.openDirect(otherUserId);
      navigate(`/chat/${conv.id}`);
    } catch (err) {
      toast({ title: "Could not open chat", description: friendlyErrorText(err), variant: "destructive" });
    }
  };

  const pendingCount = incoming.filter((r) => r.status === "PENDING").length;
  const q = tab === "incoming" ? incomingQ : outgoingQ;
  const list = tab === "incoming" ? incoming : outgoing;

  const tabs: { id: RequestVariant; label: string; badge?: number }[] = [
    { id: "incoming", label: "Incoming", badge: pendingCount },
    { id: "outgoing", label: "Outgoing" },
  ];

  return (
    <AppLayout
      title="Contact requests"
      backTo="/notifications"
      pullToRefresh={async () => {
        await Promise.all([incomingQ.refetch(), outgoingQ.refetch()]);
      }}
    >
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">Control who can see your phone number and email.</p>

        <div role="tablist" aria-label="Request type" className="grid grid-cols-2 gap-1 rounded-2xl border border-border bg-muted/50 p-1">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls="requests-panel"
                onClick={() => setTab(t.id)}
                className={cn(
                  "press flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
                )}
              >
                {t.label}
                {!!t.badge && (
                  <span className="min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-xs font-bold leading-none text-primary-foreground">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id="requests-panel" aria-labelledby={`tab-${tab}`}>
          {q.isLoading ? (
            <RequestsSkeleton />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} retrying={q.isRefetching} />
          ) : list.length === 0 ? (
            tab === "incoming" ? (
              <EmptyState
                icon="inbox"
                title="No requests yet"
                description="When a member asks to see your contact details, the request shows up here."
              />
            ) : (
              <EmptyState
                icon="users"
                title="You have not asked anyone yet"
                description="Open a member in the directory whose details are private to send a request."
                action={{ label: "Browse directory", onClick: () => navigate("/directory") }}
              />
            )
          ) : (
            <div className="space-y-3">
              {list.map((r, i) => (
                <RequestCard
                  key={r.id}
                  r={r}
                  variant={tab}
                  index={i}
                  busy={busyIds.has(r.id)}
                  onApprove={tab === "incoming" ? (row) => respondMutation.mutate({ id: row.id, approve: true }) : undefined}
                  onDecline={tab === "incoming" ? (row) => void handleDecline(row) : undefined}
                  onStartChat={(uid) => void handleStartChat(uid)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
