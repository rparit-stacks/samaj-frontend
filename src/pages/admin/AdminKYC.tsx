import { ShieldCheck } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminPageHeader } from "@/components/admin/kit/AdminPageHeader";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

/**
 * Shown only when `VITE_ADMIN_KYC_ENABLED=true`. There is no KYC service on the backend yet,
 * so the queue is empty by design and nothing is invented here.
 */
export default function AdminKYC() {
  return (
    <AdminLayout>
      <AdminPageHeader title="KYC verification" description="Review identity verification requests from members." />
      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <EmptyState
          icon={<ShieldCheck className="h-8 w-8 text-primary" />}
          title="No verification requests"
          description="When members submit identity documents for verification, they will be listed here for you to approve or reject."
        />
        <div className="flex justify-center pb-8">
          <Button asChild variant="outline" className="press min-h-11">
            <Link to="/admin/users">Go to user management</Link>
          </Button>
        </div>
      </div>
    </AdminLayout>
  );
}
