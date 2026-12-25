import { History, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Accordion } from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { adminDonationApi, adminSettingsApi } from "@/lib/api";
import { AdminPageHeader } from "@/components/admin/kit/AdminPageHeader";
import { BannersSection } from "@/components/admin/settings/BannersSection";
import { MaintenancePanel, PaymentsPanel, SmtpPanel, StoragePanel } from "@/components/admin/settings/SettingsForms";

function SettingsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading settings">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-64 max-w-full" /></div>
        </div>
        <Skeleton className="aspect-[16/5] w-full rounded-xl" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-56 max-w-full" /></div>
        </div>
      ))}
    </div>
  );
}

export default function AdminSettings() {
  const { data: settings, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: adminSettingsApi.getAll,
  });

  // Payments config loads separately so a failure there never blanks the page.
  const donation = useQuery({
    queryKey: ["admin", "donation", "config"],
    queryFn: adminDonationApi.getConfig,
  });

  return (
    <AdminLayout>
      <AdminPageHeader title="Settings" description="Homepage banners, email, storage, maintenance and online donations." />

      {isLoading ? (
        <SettingsSkeleton />
      ) : isError || !settings ? (
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : (
        <div className="space-y-4">
          <BannersSection banners={settings.cmsBanners ?? []} />

          <Accordion type="multiple" className="space-y-3">
            {settings.smtp && <SmtpPanel initial={settings.smtp} />}
            {settings.maintenanceMode && <MaintenancePanel initial={settings.maintenanceMode} />}
            {settings.storageConfig && <StoragePanel initial={settings.storageConfig} />}
            {donation.data && <PaymentsPanel config={donation.data} />}
          </Accordion>

          {donation.isLoading && <Skeleton className="h-[74px] w-full rounded-2xl" />}
          {donation.isError && (
            <ErrorState compact title="Could not load donation settings" error={donation.error} onRetry={() => donation.refetch()} retrying={donation.isRefetching} />
          )}

          <Link
            to="/admin/audit-logs"
            className="press flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-left shadow-sm"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><History className="h-5 w-5" aria-hidden /></span>
            <span className="flex-1">
              <span className="block font-bold text-foreground">Audit logs</span>
              <span className="block text-sm text-muted-foreground">Every settings change is recorded with who made it and when.</span>
            </span>
            <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />
          </Link>
        </div>
      )}
    </AdminLayout>
  );
}
