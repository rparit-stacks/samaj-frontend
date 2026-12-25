import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Eye, Heart, HeartHandshake, Send, ShieldOff, Star } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { PullToRefresh } from "@/components/layout/PullToRefresh";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  DashSection,
  InterestRow,
  RowsSkeleton,
  StatTile,
  StatTilesSkeleton,
} from "@/components/matrimony/view-dashboard-parts";
import { initialsOf } from "@/components/feeds/utils";
import { matrimonyApi, type MatrimonyInterest, type Paginated } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useToast } from "@/hooks/use-toast";

const RECEIVED_KEY = ["matrimony-interests", "received"] as const;
const SENT_KEY = ["matrimony-interests", "sent"] as const;

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function MatrimonyDashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const [busy, setBusy] = useState<{ id: string; action: "accept" | "decline" } | null>(null);

  const fresh = { staleTime: 45_000, refetchOnWindowFocus: false } as const;
  const stats = useQuery({
    ...fresh,
    queryKey: ["matrimony-dashboard"],
    queryFn: () => matrimonyApi.dashboard(),
  });
  const received = useQuery({
    ...fresh,
    queryKey: RECEIVED_KEY,
    queryFn: () => matrimonyApi.listInterestsReceived({ page: 0, size: 20 }),
  });
  const sent = useQuery({
    ...fresh,
    queryKey: SENT_KEY,
    queryFn: () => matrimonyApi.listInterestsSent({ page: 0, size: 20 }),
  });
  const favorites = useQuery({
    ...fresh,
    queryKey: ["matrimony-favorites"],
    queryFn: () => matrimonyApi.listFavorites(),
  });

  const respond = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "decline" }) =>
      action === "accept" ? matrimonyApi.acceptInterest(id) : matrimonyApi.rejectInterest(id),
    onMutate: async ({ id, action }) => {
      setBusy({ id, action });
      await qc.cancelQueries({ queryKey: RECEIVED_KEY });
      const prev = qc.getQueryData<Paginated<MatrimonyInterest>>(RECEIVED_KEY);
      if (prev) {
        qc.setQueryData<Paginated<MatrimonyInterest>>(RECEIVED_KEY, {
          ...prev,
          content: prev.content.map((i) =>
            i.id === id ? { ...i, status: action === "accept" ? "ACCEPTED" : "REJECTED" } : i,
          ),
        });
      }
      return { prev };
    },
    onSuccess: (_d, { action }) => {
      toast({ title: action === "accept" ? "Interest accepted" : "Interest declined" });
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(RECEIVED_KEY, ctx.prev);
      toast({ title: "Could not update the interest", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => {
      setBusy(null);
      void qc.invalidateQueries({ queryKey: ["matrimony-interests"] });
      void qc.invalidateQueries({ queryKey: ["matrimony-dashboard"] });
    },
  });

  const handleDecline = async (i: MatrimonyInterest) => {
    const ok = await confirm({
      title: "Decline this interest?",
      description: "The member will be told that you are not interested. This cannot be undone.",
      confirmLabel: "Decline",
      destructive: true,
    });
    if (ok) respond.mutate({ id: i.id, action: "decline" });
  };

  const refreshAll = async () => {
    await Promise.all([stats.refetch(), received.refetch(), sent.refetch(), favorites.refetch()]);
  };

  const d = stats.data;

  return (
    <MatrimonyLayout title="Matrimony dashboard">
      <PullToRefresh onRefresh={refreshAll} className="h-[calc(100dvh-9rem)] overflow-y-auto md:h-auto md:overflow-visible">
        <div className="mx-auto max-w-2xl space-y-8 p-4 pb-8 md:p-6">
          <p className="text-sm text-muted-foreground">Your interests, shortlist and activity in one place.</p>

          {/* Stats */}
          {stats.isLoading ? (
            <StatTilesSkeleton />
          ) : stats.isError ? (
            <ErrorState compact error={stats.error} onRetry={() => stats.refetch()} retrying={stats.isRefetching} />
          ) : d ? (
            <div className="grid grid-cols-2 gap-3">
              <StatTile index={0} icon={Heart} label="Interests received" value={d.interestsReceived} onClick={() => scrollToSection("received")} />
              <StatTile index={1} icon={Send} label="Interests sent" value={d.interestsSent} onClick={() => scrollToSection("sent")} />
              <StatTile index={2} icon={HeartHandshake} label="Matches" value={d.interestsAccepted} to="/matrimony/chats" />
              <StatTile index={3} icon={Eye} label="Profile views" value={d.profileViewsTotal} />
              <StatTile index={4} icon={Star} label="Shortlisted" value={d.shortlistCount} onClick={() => scrollToSection("shortlist")} />
              <StatTile index={5} icon={ShieldOff} label="Blocked" value={d.blockedUsersCount} />
            </div>
          ) : null}

          {/* Received */}
          <DashSection id="received" title="Interests received" subtitle="Members who would like to connect with you.">
            {received.isLoading ? (
              <RowsSkeleton />
            ) : received.isError ? (
              <ErrorState compact error={received.error} onRetry={() => received.refetch()} retrying={received.isRefetching} />
            ) : (received.data?.content ?? []).length === 0 ? (
              <EmptyState
                className="py-8"
                icon="heart"
                title="No interests yet"
                description="When someone shows interest in your profile, it will appear here."
                action={{ label: "Browse profiles", onClick: () => navigate("/matrimony") }}
              />
            ) : (
              <ul className="space-y-2" aria-live="polite">
                {received.data!.content.map((i) => (
                  <InterestRow
                    key={i.id}
                    interest={i}
                    direction="received"
                    busy={busy?.id === i.id ? busy.action : null}
                    onAccept={() => respond.mutate({ id: i.id, action: "accept" })}
                    onDecline={() => handleDecline(i)}
                  />
                ))}
              </ul>
            )}
          </DashSection>

          {/* Sent */}
          <DashSection id="sent" title="Interests sent" subtitle="Profiles you have reached out to.">
            {sent.isLoading ? (
              <RowsSkeleton />
            ) : sent.isError ? (
              <ErrorState compact error={sent.error} onRetry={() => sent.refetch()} retrying={sent.isRefetching} />
            ) : (sent.data?.content ?? []).length === 0 ? (
              <EmptyState
                className="py-8"
                icon="heart"
                title="You have not sent any interests"
                description="Open a profile you like and tap Send interest."
                action={{ label: "Find matches", onClick: () => navigate("/matrimony") }}
              />
            ) : (
              <ul className="space-y-2">
                {sent.data!.content.map((i) => (
                  <InterestRow key={i.id} interest={i} direction="sent" />
                ))}
              </ul>
            )}
          </DashSection>

          {/* Shortlist */}
          <DashSection id="shortlist" title="Shortlist" subtitle="Profiles you saved for later.">
            {favorites.isLoading ? (
              <RowsSkeleton rows={2} />
            ) : favorites.isError ? (
              <ErrorState compact error={favorites.error} onRetry={() => favorites.refetch()} retrying={favorites.isRefetching} />
            ) : (favorites.data ?? []).length === 0 ? (
              <EmptyState
                className="py-8"
                icon="search"
                title="Your shortlist is empty"
                description="Tap the star on a profile to save it here."
                action={{ label: "Browse profiles", onClick: () => navigate("/matrimony") }}
              />
            ) : (
              <ul className="space-y-2">
                {favorites.data!.map((f) => (
                  <li key={f.id}>
                    <Link
                      to={`/matrimony/${f.id}`}
                      className="press-sm flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Avatar className="h-12 w-12">
                        {f.primaryPhotoUrl && <AvatarImage src={f.primaryPhotoUrl} alt="" className="object-cover" />}
                        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initialsOf(f.displayName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{f.displayName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[f.age ? `${f.age} yrs` : "", f.profession, f.city].filter(Boolean).join(", ")}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </DashSection>

          <Button variant="outline" className="press min-h-[48px] w-full gap-2" asChild>
            <Link to="/notifications">
              <Bell className="h-5 w-5" />
              Notifications
            </Link>
          </Button>
        </div>
      </PullToRefresh>
      {confirmDialog}
    </MatrimonyLayout>
  );
}
