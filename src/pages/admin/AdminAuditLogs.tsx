import { useState } from "react";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminSettingsApi } from "@/lib/api";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, StatusChip, type ChipTone } from "@/components/admin/kit";

/** Radix Select forbids `value=""` on items. */
const FILTER_ALL = "__all__";

const ACTION_TONE: Record<string, ChipTone> = { CREATE: "success", UPDATE: "info", DELETE: "danger" };

export default function AdminAuditLogs() {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [resource, setResource] = useState(FILTER_ALL);

  const { data: logsPage, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "audit-logs", page, size, resource],
    queryFn: () =>
      adminSettingsApi.listAuditLogs({ page, size, resource: resource === FILTER_ALL ? undefined : resource }),
  });

  return (
    <AdminLayout>
      <AdminPageHeader title="Audit logs" description="Every configuration change and administrative action, newest first." />

      <AdminFilterBar>
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="resource-filter">Resource</Label>
            <Select value={resource} onValueChange={(v) => { setResource(v); setPage(0); }}>
              <SelectTrigger id="resource-filter"><SelectValue placeholder="All resources" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={FILTER_ALL}>All resources</SelectItem>
                <SelectItem value="SMTP_CONFIG">SMTP configuration</SelectItem>
                <SelectItem value="MAINTENANCE_MODE">Maintenance mode</SelectItem>
                <SelectItem value="STORAGE_CONFIG">Storage configuration</SelectItem>
                <SelectItem value="BANNER">Banners</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="page-size">Per page</Label>
            <Select value={String(size)} onValueChange={(v) => { setSize(parseInt(v)); setPage(0); }}>
              <SelectTrigger id="page-size"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100].map((n) => <SelectItem key={n} value={String(n)}>{n} per page</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </AdminFilterBar>

      {isLoading ? (
        <AdminListSkeleton rows={5} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : !logsPage || logsPage.content.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-8 w-8 text-primary" />}
          title="No audit logs found"
          description={resource === FILTER_ALL ? "Actions taken by admins will be recorded here." : "Nothing recorded for this resource yet."}
          action={resource === FILTER_ALL ? undefined : { label: "Show all resources", onClick: () => { setResource(FILTER_ALL); setPage(0); } }}
        />
      ) : (
        <>
          <ul className="space-y-3">
            {logsPage.content.map((log, i) => (
              <li key={log.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip label={log.action} tone={ACTION_TONE[log.action] ?? "neutral"} />
                  <StatusChip label={log.resource.replace(/_/g, " ")} tone="primary" />
                  <span className="text-sm text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="font-medium text-foreground">Admin ID</dt>
                    <dd className="break-all font-mono text-xs text-muted-foreground">{log.adminUserId}</dd>
                  </div>
                  {log.ipAddress && (
                    <div>
                      <dt className="font-medium text-foreground">IP address</dt>
                      <dd className="text-muted-foreground">{log.ipAddress}</dd>
                    </div>
                  )}
                </dl>
                {log.changesBefore && (
                  <div className="mt-3">
                    <p className="text-sm font-medium text-foreground">Before</p>
                    <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-muted p-3 font-mono text-xs text-foreground/80">{log.changesBefore}</pre>
                  </div>
                )}
                {log.changesAfter && (
                  <div className="mt-3">
                    <p className="text-sm font-medium text-foreground">After</p>
                    <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-success/10 p-3 font-mono text-xs text-foreground/80">{log.changesAfter}</pre>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {logsPage.totalPages > 1 && (
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
              <p className="text-sm text-muted-foreground" role="status">
                Page {logsPage.number + 1} of {logsPage.totalPages} ({logsPage.totalElements} total)
              </p>
              <div className="flex gap-2">
                <Button variant="outline" className="press min-h-11" onClick={() => setPage(Math.max(0, page - 1))} disabled={logsPage.first || isRefetching}>
                  <ChevronLeft className="mr-1 h-4 w-4" aria-hidden /> Previous
                </Button>
                <Button variant="outline" className="press min-h-11" onClick={() => setPage(page + 1)} disabled={logsPage.last || isRefetching}>
                  Next <ChevronRight className="ml-1 h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
