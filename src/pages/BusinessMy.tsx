import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { businessApi, type BusinessSummaryDto } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { Briefcase, Plus, Edit2, Trash2, Clock, ArrowRight, MapPin, Loader2 } from "lucide-react";
import {
  BusinessThumb, CategoryChip, MyListingSkeleton, STATUS_META, StatusChip, stagger,
} from "@/components/business/business-parts";
import { APP_PAGE_CONTAINER } from "@/lib/pageLayout";

type Status = BusinessSummaryDto["status"];

/** The summary DTO has no rejection reason, so fetch it (same query as the edit form) only for rejected listings. */
function RejectionReason({ id }: { id: string }) {
  const { data } = useQuery({
    queryKey: ["business", "my", id],
    queryFn: () => businessApi.getMine(id),
    staleTime: 60_000,
  });
  if (!data?.rejectionReason) return null;
  return (
    <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm leading-snug">
      <span className="font-semibold">Reason: </span>{data.rejectionReason}
    </p>
  );
}

const actionCls =
  "press flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function ListingCard({
  b, index, deleting, onDelete,
}: { b: BusinessSummaryDto; index: number; deleting: boolean; onDelete: (b: BusinessSummaryDto) => void }) {
  return (
    <article className="rise-in overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card" style={stagger(index)}>
      <div className="flex items-center gap-3 p-3">
        <BusinessThumb photo={b.firstPhoto} name={b.name} className="w-16" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug">{b.name}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {b.category && <CategoryChip>{b.category}</CategoryChip>}
            {b.city && (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {b.city}
              </span>
            )}
          </div>
          <StatusChip status={b.status} />
        </div>
      </div>
      {b.status === "REJECTED" && (
        <div className="px-3 pb-3"><RejectionReason id={b.id} /></div>
      )}
      <div className="flex gap-2 border-t border-border/50 p-2">
        {b.status === "APPROVED" && (
          <Link to={`/business/${b.id}`} className={cn(actionCls, "bg-primary/10 text-primary")}>
            View <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
        {b.status !== "BANNED" && (
          <Link to={`/business/${b.id}/edit`} className={cn(actionCls, "bg-muted text-foreground")}>
            <Edit2 className="h-4 w-4" aria-hidden /> Edit
          </Link>
        )}
        <button
          type="button"
          disabled={deleting}
          onClick={() => onDelete(b)}
          className={cn(actionCls, "text-destructive active:bg-destructive/10 disabled:opacity-60")}
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
          {deleting ? "Deleting" : "Delete"}
        </button>
      </div>
    </article>
  );
}

export default function BusinessMy() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["business", "my"],
    queryFn: () => businessApi.listMine({ size: 50 }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => businessApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business"] });
      toast({ title: "Listing deleted" });
    },
    onError: (err) => toast({ title: "Could not delete the listing", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const onDelete = async (b: BusinessSummaryDto) => {
    if (await confirm({
      title: `Delete "${b.name}"?`,
      description: "This permanently removes the listing. This cannot be undone.",
      confirmLabel: "Delete listing",
      destructive: true,
    })) deleteMutation.mutate(b.id);
  };

  const listings = data?.content ?? [];
  const counts = listings.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] ?? 0) + 1;
    return acc;
  }, {} as Partial<Record<Status, number>>);

  return (
    <AppLayout title="My businesses" backTo="/business" pullToRefresh={async () => { await refetch(); }}>
      <div className={cn(APP_PAGE_CONTAINER, "space-y-4")}>
        {!isLoading && !isError && listings.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
              {listings.length} listing{listings.length === 1 ? "" : "s"}
              {isRefetching && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" aria-label="Refreshing" />}
            </p>
            <Button asChild className="press min-h-11 gap-2 rounded-xl">
              <Link to="/business/create"><Plus className="h-[18px] w-[18px]" /> Add your business</Link>
            </Button>
          </div>
        )}

        <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-muted/50 p-4 text-sm text-muted-foreground">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
          <p>New and edited listings are reviewed by admins before they appear in the directory.</p>
        </div>

        {isLoading ? (
          <MyListingSkeleton />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-8 w-8 text-primary" />}
            title="You have no listings yet"
            description="Add your business and let the community find and contact you."
            action={{ label: "Create your first listing", onClick: () => navigate("/business/create") }}
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-2" aria-label="Listings by status">
              {(["APPROVED", "PENDING", "REJECTED", "BANNED"] as Status[]).filter((s) => counts[s]).map((s) => (
                <span key={s} className={cn("inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium", STATUS_META[s].tile)}>
                  <span className="font-bold tabular-nums">{counts[s]}</span> {STATUS_META[s].label}
                </span>
              ))}
            </div>
            <div className="space-y-3">
              {listings.map((b, i) => (
                <ListingCard
                  key={b.id}
                  b={b}
                  index={i}
                  deleting={deleteMutation.isPending && deleteMutation.variables === b.id}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </>
        )}
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
