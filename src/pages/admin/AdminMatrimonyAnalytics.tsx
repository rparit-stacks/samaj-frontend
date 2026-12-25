import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle, Heart, MessageSquare, Shield, ShieldAlert, Users } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminPageHeader, AdminStatsSkeleton } from "@/components/admin/kit";
import { MatrimonyAdminNav } from "@/components/admin/MatrimonyAdminNav";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { adminMatrimonyApi } from "@/lib/api";

const C = {
  success: "hsl(var(--success))",
  warning: "hsl(var(--warning))",
  destructive: "hsl(var(--destructive))",
  accent: "hsl(var(--accent))",
  primary: "hsl(var(--primary))",
  muted: "hsl(var(--muted-foreground) / 0.35)",
};

const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%");

function ChartCard({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-border bg-card p-4 shadow-sm ${className ?? ""}`}>
      <h2 className="mb-3 text-base font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Legend({ items }: { items: { name: string; value: number; color: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1">
      {items.map((it) => (
        <li key={it.name} className="flex items-center gap-1.5 text-sm text-foreground">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: it.color }} aria-hidden />
          {it.name}: <span className="font-semibold tabular-nums">{it.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}

function Donut({ data }: { data: { name: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="py-10 text-center text-sm text-muted-foreground">No data to chart yet.</p>;
  return (
    <>
      <div role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(", ")}>
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v: number) => v.toLocaleString()} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <Legend items={data} />
    </>
  );
}

export default function AdminMatrimonyAnalytics() {
  const q = useQuery({
    queryKey: ["admin", "matrimony", "analytics"],
    queryFn: () => adminMatrimonyApi.getAnalytics(),
    refetchInterval: 30000,
  });
  const d = q.data;

  return (
    <AdminLayout>
      <AdminPageHeader title="Matrimony" description="Platform health and member engagement." />
      <MatrimonyAdminNav />

      {q.isLoading ? (
        <div className="space-y-5">
          <AdminStatsSkeleton count={6} />
          <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div>
        </div>
      ) : q.isError || !d ? (
        q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : (
          <EmptyState icon="inbox" title="No analytics available" description="Numbers will appear once matrimony profiles exist." action={{ label: "Refresh", onClick: () => q.refetch() }} />
        )
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard title="Total profiles" value={d.totalProfiles.toLocaleString()} subtitle={`${d.hiddenProfiles.toLocaleString()} hidden`} icon={Users} />
            <StatCard title="Active profiles" value={d.activeProfiles.toLocaleString()} subtitle={`${pct(d.activeProfiles, d.totalProfiles)} of total`} icon={CheckCircle} />
            <StatCard title="Verified" value={d.verifiedProfiles.toLocaleString()} subtitle={`${d.verificationRate.toFixed(1)}% verified`} icon={Shield} />
            <StatCard title="Interests sent" value={d.totalInterests.toLocaleString()} subtitle={d.totalProfiles > 0 ? `${(d.totalInterests / d.totalProfiles).toFixed(1)} per profile` : undefined} icon={Heart} />
            <StatCard title="Conversations" value={d.totalConversations.toLocaleString()} subtitle={d.totalInterests > 0 ? `${pct(d.totalConversations, d.totalInterests)} of interests` : undefined} icon={MessageSquare} />
            <StatCard title="Active blocks" value={d.blockCount.toLocaleString()} subtitle={d.totalProfiles > 0 ? `${pct(d.blockCount, d.totalProfiles)} of profiles` : undefined} icon={ShieldAlert} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Profile status">
              <Donut data={[
                { name: "Active", value: d.activeProfiles, color: C.success },
                { name: "Draft", value: d.draftProfiles, color: C.warning },
                { name: "Paused", value: d.pausedProfiles, color: C.destructive },
              ]} />
            </ChartCard>
            <ChartCard title="Verification">
              <Donut data={[
                { name: "Verified", value: d.verifiedProfiles, color: C.accent },
                { name: "Not verified", value: Math.max(0, d.totalProfiles - d.verifiedProfiles), color: C.muted },
              ]} />
            </ChartCard>
            <ChartCard title="Engagement" className="lg:col-span-2">
              {d.totalInterests + d.totalConversations === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No interests or conversations yet.</p>
              ) : (
                <div role="img" aria-label={`Interests ${d.totalInterests}, conversations ${d.totalConversations}`}>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={[{ name: "Interests", value: d.totalInterests }, { name: "Conversations", value: d.totalConversations }]}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tickLine={false} />
                      <YAxis allowDecimals={false} width={36} tickLine={false} axisLine={false} />
                      <Tooltip formatter={(v: number) => v.toLocaleString()} />
                      <Bar dataKey="value" fill={C.primary} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
