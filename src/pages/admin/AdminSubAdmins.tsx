import { useState, type CSSProperties } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Check, Clock, UserCheck, Mail, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { adminSystemApi, type AdminServiceKey, type ChildAdminSummary } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { friendlyErrorText } from "@/lib/errors";
import { AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, StatusChip } from "@/components/admin/kit";

const ALL_SERVICE_KEYS: AdminServiceKey[] = [
  "COMMUNITY", "DIRECTORY", "EMERGENCY", "DOCUMENTS", "CHAT",
  "NEWS", "EVENTS", "KYC", "NOTIFICATIONS", "HISTORY",
  "APP_CONFIG", "EXAM", "MATRIMONY", "GALLERY", "SUGGESTION",
  "ACHIEVER", "BUSINESS", "DONATION", "JOBS",
];

const SERVICE_LABELS: Record<AdminServiceKey, string> = {
  COMMUNITY: "Community",
  DIRECTORY: "Directory",
  EMERGENCY: "Emergency",
  DOCUMENTS: "Documents",
  CHAT: "Chat",
  NEWS: "News & Content",
  EVENTS: "Events",
  KYC: "KYC Verification",
  NOTIFICATIONS: "Notifications",
  HISTORY: "Samaj History",
  APP_CONFIG: "App Config",
  EXAM: "Exams",
  MATRIMONY: "Matrimony",
  GALLERY: "Gallery",
  SUGGESTION: "Suggestions",
  ACHIEVER: "Achievers",
  BUSINESS: "Business",
  DONATION: "Donations",
  JOBS: "Job Listings",
};


function ServiceSelector({ selected, onChange }: { selected: AdminServiceKey[]; onChange: (keys: AdminServiceKey[]) => void }) {
  const toggle = (k: AdminServiceKey) => onChange(selected.includes(k) ? selected.filter((s) => s !== k) : [...selected, k]);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Services">
      {ALL_SERVICE_KEYS.map((k) => {
        const active = selected.includes(k);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(k)}
            className={cn(
              "press inline-flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "border-primary bg-primary/10 text-primary" : "border-input bg-card text-muted-foreground",
            )}
          >
            {active && <Check className="h-4 w-4" aria-hidden />}
            {SERVICE_LABELS[k]}
          </button>
        );
      })}
    </div>
  );
}

function ServiceTags({ keys }: { keys: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {keys.map((k) => (
        <span key={k} className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground/80">
          {SERVICE_LABELS[k as AdminServiceKey] ?? k}
        </span>
      ))}
    </div>
  );
}

type Tab = "admins" | "invitations";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminSubAdmins() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [tab, setTab] = useState<Tab>("admins");
  const [search, setSearch] = useState("");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteKeys, setInviteKeys] = useState<AdminServiceKey[]>([]);
  const [inviteTouched, setInviteTouched] = useState(false);

  const [editing, setEditing] = useState<ChildAdminSummary | null>(null);
  const [editKeys, setEditKeys] = useState<AdminServiceKey[]>([]);
  const [editStatus, setEditStatus] = useState<"ACTIVE" | "SUSPENDED">("ACTIVE");

  const adminsQ = useQuery({
    queryKey: ["admin", "system", "child-admins"],
    queryFn: () => adminSystemApi.listChildAdmins(),
  });
  const invitesQ = useQuery({
    queryKey: ["admin", "system", "invitations"],
    queryFn: adminSystemApi.listPendingInvitations,
  });
  const invitations = invitesQ.data;

  const inviteMutation = useMutation({
    mutationFn: ({ email, serviceKeys }: { email: string; serviceKeys: AdminServiceKey[] }) =>
      adminSystemApi.inviteChildAdmin({ email, serviceKeys }),
    onSuccess: (_, vars) => {
      toast.success(`Invitation sent to ${vars.email}`);
      qc.invalidateQueries({ queryKey: ["admin", "system", "invitations"] });
      setInviteOpen(false);
      setInviteEmail("");
      setInviteKeys([]);
      setInviteTouched(false);
      setTab("invitations");
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, serviceKeys, status }: { id: string; serviceKeys: AdminServiceKey[]; status: string }) =>
      adminSystemApi.updateChildAdmin(id, { serviceKeys, status }),
    onSuccess: () => {
      toast.success("Sub-admin updated");
      qc.invalidateQueries({ queryKey: ["admin", "system", "child-admins"] });
      setEditing(null);
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const cancelInviteMutation = useMutation({
    mutationFn: (id: string) => adminSystemApi.cancelInvitation(id),
    onSuccess: () => {
      toast.success("Invitation cancelled");
      qc.invalidateQueries({ queryKey: ["admin", "system", "invitations"] });
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const admins = (adminsQ.data?.content ?? []).filter((a) => !search.trim() || (a.email ?? "").toLowerCase().includes(search.toLowerCase()));
  const activeCount = admins.filter((a) => String(a.status).toUpperCase() === "ACTIVE").length;

  const openEdit = (a: ChildAdminSummary) => {
    setEditing(a);
    setEditKeys(a.serviceKeys as AdminServiceKey[]);
    setEditStatus(String(a.status).toUpperCase() === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
  };

  const emailError = inviteTouched && !inviteEmail.trim() ? "Email is required." : inviteTouched && !EMAIL_RE.test(inviteEmail.trim()) ? "Enter a valid email address." : null;
  const keysError = inviteTouched && inviteKeys.length === 0 ? "Select at least one service." : null;

  const submitInvite = () => {
    setInviteTouched(true);
    if (!EMAIL_RE.test(inviteEmail.trim()) || inviteKeys.length === 0) return;
    inviteMutation.mutate({ email: inviteEmail.trim(), serviceKeys: inviteKeys });
  };

  const submitEdit = () => {
    if (!editing) return;
    if (editKeys.length === 0) { toast.error("Select at least one service."); return; }
    updateMutation.mutate({ id: editing.id, serviceKeys: editKeys, status: editStatus });
  };

  const onCancelInvite = async (id: string, email: string) => {
    const ok = await confirm({
      title: "Cancel this invitation?",
      description: `${email} will no longer be able to use the invitation link.`,
      confirmLabel: "Cancel invitation",
      cancelLabel: "Keep",
      destructive: true,
    });
    if (ok) cancelInviteMutation.mutate(id);
  };

  const editDirty = !!editing && (editStatus !== (String(editing.status).toUpperCase() === "SUSPENDED" ? "SUSPENDED" : "ACTIVE") ||
    [...editKeys].sort().join() !== [...editing.serviceKeys].sort().join());

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Sub admins"
        description="Invite and manage admins with restricted service access."
        actions={
          <Button className="press min-h-11" onClick={() => setInviteOpen(true)}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> Invite admin
          </Button>
        }
      />

      <div role="tablist" aria-label="Sub admin sections" className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:inline-grid sm:w-96">
        {(["admins", "invitations"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "press flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-medium",
              tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {t === "admins" ? <UserCheck className="h-4 w-4" aria-hidden /> : <Clock className="h-4 w-4" aria-hidden />}
            {t === "admins" ? `Admins${adminsQ.data ? ` (${adminsQ.data.content.length})` : ""}` : `Pending${invitations ? ` (${invitations.length})` : ""}`}
          </button>
        ))}
      </div>

      {tab === "admins" && (
        <>
          <AdminFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search by email" />
          {adminsQ.isLoading ? (
            <AdminListSkeleton rows={3} />
          ) : adminsQ.isError ? (
            <ErrorState error={adminsQ.error} onRetry={() => adminsQ.refetch()} retrying={adminsQ.isRefetching} />
          ) : admins.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="h-8 w-8 text-primary" />}
              title={search ? "No admins match your search" : "No sub admins yet"}
              description={search ? "Try a different email." : "Invite someone and choose which sections they can manage."}
              action={search ? { label: "Clear search", onClick: () => setSearch("") } : { label: "Invite admin", onClick: () => setInviteOpen(true) }}
            />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground" role="status">{activeCount} active, {admins.length - activeCount} suspended</p>
              <ul className="space-y-3">
                {admins.map((admin, i) => {
                  const active = String(admin.status).toUpperCase() === "ACTIVE";
                  return (
                    <li key={admin.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                      <div className="flex items-start gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary" aria-hidden>
                          {(admin.email ?? admin.phone ?? "?")[0].toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-foreground">{admin.email ?? admin.phone ?? "Unnamed admin"}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <StatusChip label={active ? "Active" : "Suspended"} tone={active ? "success" : "danger"} />
                            <span className="text-xs text-muted-foreground">{admin.serviceKeys.length} service{admin.serviceKeys.length === 1 ? "" : "s"}</span>
                          </div>
                        </div>
                        <Button variant="outline" className="press min-h-11 shrink-0" onClick={() => openEdit(admin)} aria-label={`Edit ${admin.email ?? "sub admin"}`}>
                          <Pencil className="h-4 w-4 sm:mr-2" aria-hidden /><span className="hidden sm:inline">Edit</span>
                        </Button>
                      </div>
                      {admin.serviceKeys.length > 0 && <div className="mt-3"><ServiceTags keys={admin.serviceKeys} /></div>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}

      {tab === "invitations" && (
        invitesQ.isLoading ? (
          <AdminListSkeleton rows={3} />
        ) : invitesQ.isError ? (
          <ErrorState error={invitesQ.error} onRetry={() => invitesQ.refetch()} retrying={invitesQ.isRefetching} />
        ) : (invitations ?? []).length === 0 ? (
          <EmptyState
            icon={<Mail className="h-8 w-8 text-primary" />}
            title="No pending invitations"
            description="Invitations you send will appear here until they are accepted."
            action={{ label: "Invite admin", onClick: () => setInviteOpen(true) }}
          />
        ) : (
          <ul className="space-y-3">
            {(invitations ?? []).map((inv, i) => {
              const expires = new Date(inv.expiresAt);
              const expired = expires < new Date();
              return (
                <li key={inv.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">{inv.email}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <StatusChip label={expired ? "Expired" : "Pending"} tone={expired ? "danger" : "warning"} />
                        <span className="text-xs text-muted-foreground">
                          {expired ? "Expired" : "Expires"} {expires.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      className="press min-h-11 shrink-0 border-destructive/40 text-destructive"
                      disabled={cancelInviteMutation.isPending}
                      onClick={() => onCancelInvite(inv.id, inv.email)}
                      aria-label={`Cancel invitation for ${inv.email}`}
                    >
                      <Trash2 className="h-4 w-4 sm:mr-2" aria-hidden /><span className="hidden sm:inline">Cancel</span>
                    </Button>
                  </div>
                  {inv.serviceKeys.length > 0 && <div className="mt-3"><ServiceTags keys={inv.serviceKeys} /></div>}
                </li>
              );
            })}
          </ul>
        )
      )}

      <AdminFormSheet
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Invite sub admin"
        description="An invitation email is sent to this address."
        onSubmit={submitInvite}
        submitLabel="Send invitation"
        saving={inviteMutation.isPending}
        dirty={!!inviteEmail || inviteKeys.length > 0}
      >
        <div className="space-y-2">
          <Label htmlFor="invite-email">Email address</Label>
          <Input
            id="invite-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="e.g. name@example.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            onBlur={() => setInviteTouched(true)}
            aria-invalid={!!emailError}
          />
          {emailError && <p role="alert" className="text-sm text-destructive">{emailError}</p>}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>Services they can manage</Label>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" className="press min-h-11 px-2 text-sm" onClick={() => setInviteKeys([...ALL_SERVICE_KEYS])}>Select all</Button>
              <Button type="button" variant="ghost" className="press min-h-11 px-2 text-sm" onClick={() => setInviteKeys([])}>Clear</Button>
            </div>
          </div>
          <ServiceSelector selected={inviteKeys} onChange={setInviteKeys} />
          {keysError ? <p role="alert" className="text-sm text-destructive">{keysError}</p> : <p className="text-sm text-muted-foreground">{inviteKeys.length} selected.</p>}
        </div>
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          The invited person receives a secure link, sets their own password and verifies with an OTP before getting access. The link expires in 48 hours.
        </p>
      </AdminFormSheet>

      <AdminFormSheet
        open={!!editing}
        onOpenChange={(o) => { if (!o) setEditing(null); }}
        title="Edit sub admin"
        description={editing?.email ?? undefined}
        onSubmit={submitEdit}
        submitLabel="Save changes"
        saving={updateMutation.isPending}
        dirty={editDirty}
      >
        <div className="space-y-2">
          <Label>Status</Label>
          <div role="radiogroup" aria-label="Status" className="grid grid-cols-2 gap-2">
            {(["ACTIVE", "SUSPENDED"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={editStatus === s}
                onClick={() => setEditStatus(s)}
                className={cn(
                  "press min-h-12 rounded-xl border-[1.5px] text-sm font-semibold",
                  editStatus === s ? (s === "ACTIVE" ? "border-success bg-success/10" : "border-destructive bg-destructive/10") : "border-input bg-card text-muted-foreground",
                )}
              >
                {s === "ACTIVE" ? "Active" : "Suspended"}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Suspended admins cannot sign in until reactivated.</p>
        </div>
        <div className="space-y-2">
          <Label>Services</Label>
          <ServiceSelector selected={editKeys} onChange={setEditKeys} />
          <p className="text-sm text-muted-foreground">{editKeys.length} selected.</p>
        </div>
      </AdminFormSheet>
      {confirmDialog}
    </AdminLayout>
  );
}
