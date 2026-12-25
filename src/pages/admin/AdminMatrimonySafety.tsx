import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Heart, Loader2, ShieldAlert, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, StatusChip, type ChipTone } from "@/components/admin/kit";
import { MatrimonyAdminNav, MatrimonyPager } from "@/components/admin/MatrimonyAdminNav";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminMatrimonySafetyApi, type AdminMatrimonyBlockDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

/** Radix Select forbids `value=""` on items. */
const FILTER_ALL = "__all__";

function formatDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

const statusTone = (s?: string): ChipTone => {
  switch (s?.toUpperCase()) {
    case "PENDING": return "warning";
    case "ACCEPTED": return "success";
    case "REJECTED": return "danger";
    default: return "neutral";
  }
};
const titleCase = (s?: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : "Unknown");

type Tab = "interests" | "blocks";

export default function AdminMatrimonySafety() {
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const [tab, setTab] = useState<Tab>("interests");
  const [interestPage, setInterestPage] = useState(0);
  const [interestSearch, setInterestSearch] = useState("");
  const [interestStatus, setInterestStatus] = useState(FILTER_ALL);
  const [blockPage, setBlockPage] = useState(0);
  const [blockSearch, setBlockSearch] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);

  const interestsQ = useQuery({
    queryKey: ["admin", "matrimony", "safety", "interests", interestPage, interestSearch, interestStatus],
    queryFn: () =>
      adminMatrimonySafetyApi.listInterests({
        page: interestPage,
        size: 20,
        q: interestSearch || undefined,
        status: interestStatus === FILTER_ALL ? undefined : interestStatus,
      }),
  });

  const blocksQ = useQuery({
    queryKey: ["admin", "matrimony", "safety", "blocks", blockPage, blockSearch],
    queryFn: () => adminMatrimonySafetyApi.listBlocks({ page: blockPage, size: 20, q: blockSearch || undefined }),
  });

  const unblockMutation = useMutation({
    mutationFn: (block: AdminMatrimonyBlockDto) => adminMatrimonySafetyApi.unblockUser(block.ownerUserId, block.blockedUserId),
    onMutate: (block) => setActingId(block.id),
    onSettled: () => setActingId(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "matrimony", "safety", "blocks"] });
      toast.success("Block removed");
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const askUnblock = async (b: AdminMatrimonyBlockDto) => {
    const ok = await confirm({
      title: "Remove this block?",
      description: `${b.blockedEmail} will be able to see content from ${b.ownerEmail} again.`,
      confirmLabel: "Remove block",
      destructive: true,
    });
    if (ok) unblockMutation.mutate(b);
  };

  const interests = interestsQ.data;
  const blocks = blocksQ.data;
  const interestList = interests?.content ?? [];
  const blockList = blocks?.content ?? [];

  const TABS: { id: Tab; label: string; icon: typeof Heart; count?: number }[] = [
    { id: "interests", label: "Interests", icon: Heart, count: interests?.totalElements },
    { id: "blocks", label: "Blocks", icon: ShieldAlert, count: blocks?.totalElements },
  ];

  return (
    <AdminLayout>
      <AdminPageHeader title="Matrimony" description="Watch interests between members and manage user blocks." />
      <MatrimonyAdminNav />

      <div role="tablist" aria-label="Safety views" className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "press flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
            {t.count !== undefined && <span className="text-xs text-muted-foreground">({t.count})</span>}
          </button>
        ))}
      </div>

      {tab === "interests" ? (
        <section aria-label="Interests">
          <AdminFilterBar
            search={interestSearch}
            onSearchChange={(v) => { setInterestSearch(v); setInterestPage(0); }}
            searchPlaceholder="Search by profile name"
          >
            <Select value={interestStatus} onValueChange={(v) => { setInterestStatus(v); setInterestPage(0); }}>
              <SelectTrigger aria-label="Filter by status" className="sm:w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ALL}>All statuses</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="ACCEPTED">Accepted</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </AdminFilterBar>

          {interestsQ.isLoading ? (
            <AdminListSkeleton rows={5} />
          ) : interestsQ.isError ? (
            <ErrorState error={interestsQ.error} onRetry={() => interestsQ.refetch()} retrying={interestsQ.isRefetching} />
          ) : interestList.length === 0 ? (
            <EmptyState
              icon="heart"
              title={interestSearch || interestStatus !== FILTER_ALL ? "No interests match" : "No interests sent yet"}
              description={interestSearch || interestStatus !== FILTER_ALL ? "Try a different name or status." : "Interests between members will be listed here."}
              action={interestSearch || interestStatus !== FILTER_ALL ? { label: "Clear filters", onClick: () => { setInterestSearch(""); setInterestStatus(FILTER_ALL); setInterestPage(0); } } : undefined}
            />
          ) : (
            <>
              <ul className="space-y-3">
                {interestList.map((it, i) => (
                  <li key={it.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2 text-base font-semibold text-foreground">
                          <span className="break-words">{it.fromProfileName}</span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="to" />
                          <span className="break-words">{it.toProfileName}</span>
                        </p>
                        <p className="mt-1 break-all text-sm text-muted-foreground">{it.fromUserEmail} → {it.toUserEmail}</p>
                      </div>
                      <StatusChip label={titleCase(it.status)} tone={statusTone(it.status)} />
                    </div>
                    {it.message && <p className="mt-2 rounded-xl bg-muted/60 p-3 text-sm italic text-foreground/90">“{it.message}”</p>}
                    {formatDate(it.createdAt) && <p className="mt-2 text-xs text-muted-foreground">{formatDate(it.createdAt)}</p>}
                  </li>
                ))}
              </ul>
              <MatrimonyPager page={interestPage} totalPages={interests?.totalPages} onChange={setInterestPage} />
            </>
          )}
        </section>
      ) : (
        <section aria-label="Blocks">
          <AdminFilterBar
            search={blockSearch}
            onSearchChange={(v) => { setBlockSearch(v); setBlockPage(0); }}
            searchPlaceholder="Search by email"
          />
          {blocksQ.isLoading ? (
            <AdminListSkeleton rows={5} />
          ) : blocksQ.isError ? (
            <ErrorState error={blocksQ.error} onRetry={() => blocksQ.refetch()} retrying={blocksQ.isRefetching} />
          ) : blockList.length === 0 ? (
            <EmptyState
              icon="alert"
              title={blockSearch ? "No blocks match" : "No active blocks"}
              description={blockSearch ? "Try a different email." : "When a member blocks another, it will show here and you can lift it."}
              action={blockSearch ? { label: "Clear search", onClick: () => { setBlockSearch(""); setBlockPage(0); } } : undefined}
            />
          ) : (
            <>
              <ul className="space-y-3">
                {blockList.map((b, i) => {
                  const busy = actingId === b.id;
                  return (
                    <li key={b.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                      <p className="break-all text-sm text-muted-foreground">Blocked by</p>
                      <p className="break-all text-base font-semibold text-foreground">{b.ownerEmail}</p>
                      <p className="mt-2 text-sm text-muted-foreground">Person blocked</p>
                      <p className="break-all text-base font-semibold text-foreground">{b.blockedEmail}</p>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-muted-foreground">{formatDate(b.createdAt)}</span>
                        <Button variant="outline" className="press min-h-11" disabled={busy} onClick={() => askUnblock(b)}>
                          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <ShieldOff className="mr-2 h-4 w-4" aria-hidden />}
                          Remove block
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <MatrimonyPager page={blockPage} totalPages={blocks?.totalPages} onChange={setBlockPage} />
            </>
          )}
        </section>
      )}
      {confirmDialog}
    </AdminLayout>
  );
}
