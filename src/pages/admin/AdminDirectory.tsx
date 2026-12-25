import { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminDirectoryApi, type AdminDirectoryEntrySummary } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChevronRight, Loader2, Mail, MapPin, Phone, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { friendlyErrorText } from "@/lib/errors";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, StatusChip } from "@/components/admin/kit";

function initialsOf(name?: string | null): string {
  const v = (name ?? "").trim();
  if (!v) return "M";
  return v.split(" ").filter(Boolean).map((n) => n[0]!).join("").toUpperCase().slice(0, 2);
}

export default function AdminDirectory() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<AdminDirectoryEntrySummary | null>(null);

  const { data: entries, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "directory", { q }],
    queryFn: () => adminDirectoryApi.list(q),
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "directory", "detail", selected?.userId],
    queryFn: () => adminDirectoryApi.get(selected!.userId),
    enabled: !!selected,
  });
  const detail = detailQuery.data;

  const updateMutation = useMutation({
    mutationFn: (p: { userId: string; visible: boolean; showInDirectory?: boolean }) =>
      adminDirectoryApi.update(p.userId, { visible: p.visible, showInDirectory: p.showInDirectory }),
    onSuccess: async (d) => {
      toast.success("Directory entry updated");
      qc.setQueryData(["admin", "directory", "detail", d.userId], d);
      await qc.invalidateQueries({ queryKey: ["admin", "directory"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminDirectoryApi.delete(userId),
    onSuccess: async () => {
      toast.success("Removed from directory");
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["admin", "directory"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const onRemove = async () => {
    if (!selected) return;
    const ok = await confirm({
      title: "Remove from directory?",
      description: `${selected.fullName || "This member"} will no longer appear in the member directory.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(selected.userId);
  };

  const showIn = detail?.showInDirectory ?? selected?.showInDirectory ?? false;
  const visibleCard = detail?.visible ?? selected?.visible ?? false;

  return (
    <AdminLayout>
      <AdminPageHeader title="Directory" description="Manage which members appear in the directory and what details are visible." />
      <AdminFilterBar search={q} onSearchChange={setQ} searchPlaceholder="Search by name, city or email" />

      {isLoading ? (
        <AdminListSkeleton />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : !entries || entries.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8 text-primary" />}
          title={q ? "No members match your search" : "No members in the directory"}
          description={q ? "Try a different name, city or email." : "Members appear here once they join the directory."}
          action={q ? { label: "Clear search", onClick: () => setQ("") } : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {entries.map((row, i) => (
            <li key={row.userId} className="rise-in" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
              <button
                type="button"
                onClick={() => setSelected(row)}
                className="press-sm flex min-h-[72px] w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-12 w-12 shrink-0">
                  <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initialsOf(row.fullName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{row.fullName || "Member"}</p>
                  {row.city && <p className="truncate text-sm text-muted-foreground">{row.city}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusChip label={row.showInDirectory ? "Listed" : "Not listed"} tone={row.showInDirectory ? "success" : "neutral"} />
                    <StatusChip label={row.visible ? "Details visible" : "Details hidden"} tone={row.visible ? "info" : "warning"} />
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ResponsiveSheet
        open={!!selected}
        onOpenChange={(o) => { if (!o) setSelected(null); }}
        title="Directory entry"
        description="Control how this member appears to others."
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initialsOf(detail?.fullName ?? selected.fullName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{detail?.fullName ?? selected.fullName ?? "Member"}</p>
                {(detail?.profession || detail?.city || selected.city) && (
                  <p className="truncate text-sm text-muted-foreground">{detail?.profession || detail?.city || selected.city}</p>
                )}
              </div>
            </div>

            {detailQuery.isLoading ? (
              <div className="space-y-3" aria-busy="true"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div>
            ) : detailQuery.isError ? (
              <ErrorState compact error={detailQuery.error} onRetry={() => detailQuery.refetch()} retrying={detailQuery.isRefetching} />
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center gap-3"><MapPin className="h-4 w-4 text-muted-foreground" aria-hidden /><dt className="sr-only">City</dt><dd>{detail?.city ?? selected.city ?? "Not set"}</dd></div>
                <div className="flex items-center gap-3"><Phone className="h-4 w-4 text-muted-foreground" aria-hidden /><dt className="sr-only">Phone</dt><dd>{detail?.phone ?? "Hidden or not set"}</dd></div>
                <div className="flex items-center gap-3"><Mail className="h-4 w-4 text-muted-foreground" aria-hidden /><dt className="sr-only">Email</dt><dd className="break-all">{detail?.email ?? "Hidden or not set"}</dd></div>
              </dl>
            )}

            <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
              <label className="flex min-h-11 items-center justify-between gap-4">
                <span>
                  <span className="block text-sm font-medium">Show in directory</span>
                  <span className="block text-xs text-muted-foreground">When off, this member is removed from the directory for everyone.</span>
                </span>
                <Switch
                  checked={showIn}
                  disabled={!detail || updateMutation.isPending}
                  onCheckedChange={(checked) => detail && updateMutation.mutate({ userId: detail.userId, visible: detail.visible, showInDirectory: checked })}
                />
              </label>
              <label className="flex min-h-11 items-center justify-between gap-4">
                <span>
                  <span className="block text-sm font-medium">Visible details</span>
                  <span className="block text-xs text-muted-foreground">Controls whether the directory card is visible; profile privacy still applies.</span>
                </span>
                <Switch
                  checked={visibleCard}
                  disabled={!detail || updateMutation.isPending}
                  onCheckedChange={(checked) => detail && updateMutation.mutate({ userId: detail.userId, visible: checked, showInDirectory: detail.showInDirectory })}
                />
              </label>
            </div>

            <Button variant="outline" className="press min-h-12 w-full border-destructive/40 text-destructive sm:min-h-10" disabled={deleteMutation.isPending} onClick={onRemove}>
              {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="mr-2 h-4 w-4" aria-hidden />}
              Remove from directory
            </Button>
          </div>
        )}
      </ResponsiveSheet>
      {confirmDialog}
    </AdminLayout>
  );
}
