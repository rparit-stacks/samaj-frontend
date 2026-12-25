import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, KeyRound, Loader2, Mail, Pencil, Phone, Plus, Shield, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { adminUsersApi, type AdminUserSummary, type AdminUserFullDetail } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { friendlyErrorText } from "@/lib/errors";
import {
  AdminPageHeader, AdminFilterBar, AdminListSkeleton, AdminFormSheet, StatusChip, type ChipTone,
} from "@/components/admin/kit";

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "Not set";
  return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function initialsOf(name?: string | null): string {
  const v = (name ?? "").trim();
  if (!v) return "U";
  return v.split(" ").filter(Boolean).map((n) => n[0]!).join("").toUpperCase().slice(0, 2);
}

const STATUS_TONE: Record<string, ChipTone> = { ACTIVE: "success", PENDING: "warning", SUSPENDED: "danger", DELETED: "neutral" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function BoolRow({ label, value }: { label: string; value: boolean }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 border-b border-border/60 py-1 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={value ? "font-medium text-success" : "text-muted-foreground"}>{value ? "Yes" : "No"}</span>
    </div>
  );
}

function DetailBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1 rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function RoleStatusSelects({
  role, setRole, status, setStatus, allowDeleted, prefix,
}: { role: string; setRole: (v: string) => void; status: string; setStatus: (v: string) => void; allowDeleted?: boolean; prefix: string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-role`}>Role</Label>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger id={`${prefix}-role`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="USER">User</SelectItem>
            <SelectItem value="MODERATOR">Moderator</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-status`}>Status</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger id={`${prefix}-status`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
            {allowDeleted && <SelectItem value="DELETED">Deleted</SelectItem>}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [q, setQ] = useState("");
  const [role, setRole] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(0);
  const size = 20;

  const [detailId, setDetailId] = useState<string | null>(null);

  const [editing, setEditing] = useState<AdminUserSummary | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("USER");
  const [editStatus, setEditStatus] = useState("ACTIVE");
  const [editEmailVerified, setEditEmailVerified] = useState(false);
  const [editPhoneVerified, setEditPhoneVerified] = useState(false);
  const [editTouched, setEditTouched] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createRole, setCreateRole] = useState("USER");
  const [createStatus, setCreateStatus] = useState("ACTIVE");
  const [createTouched, setCreateTouched] = useState(false);

  const [tempCred, setTempCred] = useState<{ email: string; password: string } | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", { q, role, status, page, size }],
    queryFn: () => adminUsersApi.list({ page, size, q: q.trim() || undefined, role, status }),
    staleTime: 5_000,
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "users", "detail", detailId],
    queryFn: () => adminUsersApi.get(detailId!),
    enabled: !!detailId,
  });

  const updateUser = useMutation({
    mutationFn: (input: { id: string }) =>
      adminUsersApi.update(input.id, {
        name: editName || null,
        email: editEmail || null,
        phone: editPhone || null,
        role: editRole,
        status: editStatus,
        emailVerified: editEmailVerified,
        phoneVerified: editPhoneVerified,
      }),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("User updated");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const createUser = useMutation({
    mutationFn: () =>
      adminUsersApi.create({
        name: createName || null,
        email: createEmail.trim(),
        phone: createPhone.trim() || null,
        password: createPassword.trim() || null,
        role: createRole,
        status: createStatus,
      }),
    onSuccess: async (res) => {
      if (res.tempPassword) {
        // Clipboard can be blocked in a WebView, so always show the password in a dialog too.
        try {
          await navigator.clipboard.writeText(`Email: ${res.user.email ?? ""}\nTemp password: ${res.tempPassword}`);
          toast.success("User created. Temporary password copied.");
        } catch {
          toast.success("User created. Copy the temporary password shown.");
        }
        setTempCred({ email: res.user.email ?? "", password: res.tempPassword });
      } else {
        toast.success("User created");
      }
      setCreateOpen(false);
      setCreateName(""); setCreateEmail(""); setCreatePhone(""); setCreatePassword("");
      setCreateRole("USER"); setCreateStatus("ACTIVE"); setCreateTouched(false);
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const deleteUser = useMutation({
    mutationFn: (id: string) => adminUsersApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("User removed");
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const users = usersQuery.data?.content ?? [];
  const totalPages = usersQuery.data?.totalPages ?? 0;
  const hasFilters = !!q.trim() || role !== "all" || status !== "all";

  const openEdit = (u: AdminUserSummary) => {
    setEditing(u);
    setEditName(u.fullName ?? "");
    setEditEmail(u.email ?? "");
    setEditPhone(u.phone ?? "");
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditEmailVerified(u.emailVerified);
    setEditPhoneVerified(u.phoneVerified);
    setEditTouched(false);
  };

  const onDelete = async (u: AdminUserSummary) => {
    const ok = await confirm({
      title: "Delete this user?",
      description: `${u.fullName || u.email || "This user"}: the account is marked deleted and the email is anonymised. This matches the member self-delete flow.`,
      confirmLabel: "Delete user",
      destructive: true,
    });
    if (ok) deleteUser.mutate(u.id);
  };

  const prettyMetadata = (raw: string | null | undefined) => {
    if (!raw) return "None";
    try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
  };

  const clearFilters = () => { setQ(""); setRole("all"); setStatus("all"); setPage(0); };

  const editEmailErr = editTouched && editEmail.trim() && !EMAIL_RE.test(editEmail.trim()) ? "Enter a valid email address." : null;
  const submitEdit = () => {
    setEditTouched(true);
    if (!editing) return;
    if (editEmail.trim() && !EMAIL_RE.test(editEmail.trim())) return;
    updateUser.mutate({ id: editing.id });
  };
  const editDirty = !!editing && (
    editName !== (editing.fullName ?? "") || editEmail !== (editing.email ?? "") || editPhone !== (editing.phone ?? "") ||
    editRole !== editing.role || editStatus !== editing.status ||
    editEmailVerified !== editing.emailVerified || editPhoneVerified !== editing.phoneVerified
  );

  const createEmailErr = createTouched && !createEmail.trim() ? "Email is required." : createTouched && !EMAIL_RE.test(createEmail.trim()) ? "Enter a valid email address." : null;
  const submitCreate = () => {
    setCreateTouched(true);
    if (!EMAIL_RE.test(createEmail.trim())) return;
    createUser.mutate();
  };

  if (detailId) {
    return (
      <AdminLayout>
        <AdminPageHeader
          title="User detail"
          description="Full account, contact, privacy and security view for a single member."
          actions={
            <Button variant="outline" className="press min-h-11" onClick={() => setDetailId(null)}>
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden /> Back to users
            </Button>
          }
        />
        {detailQuery.isLoading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-1/3" /></div>
            </div>
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} retrying={detailQuery.isRefetching} />
        ) : detailQuery.data ? (
          <UserDetailPanel d={detailQuery.data} prettyMetadata={prettyMetadata} />
        ) : (
          <EmptyState icon="users" title="User not found" description="This account may have been removed." action={{ label: "Back to users", onClick: () => setDetailId(null) }} />
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <AdminPageHeader
        title="User management"
        description="Accounts, contact details and verification status. This is the unredacted admin view."
        actions={
          <Button className="press min-h-11" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> New user
          </Button>
        }
      />

      <AdminFilterBar search={q} onSearchChange={(v) => { setQ(v); setPage(0); }} searchPlaceholder="Search email, phone, name or profile key">
        <Select value={role} onValueChange={(v) => { setRole(v); setPage(0); }}>
          <SelectTrigger aria-label="Filter by role" className="w-36"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="USER">User</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="MODERATOR">Moderator</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
          <SelectTrigger aria-label="Filter by status" className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
            <SelectItem value="DELETED">Deleted</SelectItem>
          </SelectContent>
        </Select>
      </AdminFilterBar>

      {usersQuery.isLoading ? (
        <AdminListSkeleton rows={6} />
      ) : usersQuery.isError ? (
        <ErrorState error={usersQuery.error} onRetry={() => usersQuery.refetch()} retrying={usersQuery.isRefetching} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8 text-primary" />}
          title={hasFilters ? "No users match your filters" : "No users yet"}
          description={hasFilters ? "Try a different search or clear the filters." : "Create the first account to get started."}
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : { label: "New user", onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground" role="status">
            {usersQuery.data?.totalElements ?? users.length} user{(usersQuery.data?.totalElements ?? users.length) === 1 ? "" : "s"}
          </p>

          {/* Phones: stacked cards */}
          <ul className="space-y-3 md:hidden">
            {users.map((u, i) => (
              <li key={u.id} className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                <div className="flex items-start gap-3">
                  <Avatar className="h-11 w-11 shrink-0">
                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initialsOf(u.fullName)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">{u.fullName ?? u.email ?? "Unnamed user"}</p>
                    {u.email && <p className="truncate text-sm text-muted-foreground">{u.email}</p>}
                    {u.phone && <p className="truncate text-sm text-muted-foreground">{u.phone}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusChip label={u.status.charAt(0) + u.status.slice(1).toLowerCase()} tone={STATUS_TONE[u.status] ?? "neutral"} />
                      <StatusChip label={u.role.charAt(0) + u.role.slice(1).toLowerCase()} tone="primary" />
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Button variant="outline" className="press min-h-11" onClick={() => setDetailId(u.id)}><Eye className="mr-1 h-4 w-4" aria-hidden />View</Button>
                  <Button variant="outline" className="press min-h-11" onClick={() => openEdit(u)}><Pencil className="mr-1 h-4 w-4" aria-hidden />Edit</Button>
                  <Button variant="outline" className="press min-h-11 border-destructive/40 text-destructive" onClick={() => onDelete(u)} disabled={deleteUser.isPending} aria-label={`Delete ${u.fullName ?? u.email ?? "user"}`}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">User</th>
                  <th scope="col" className="hidden p-3 font-medium lg:table-cell">Phone</th>
                  <th scope="col" className="p-3 font-medium">Role</th>
                  <th scope="col" className="p-3 font-medium">Status</th>
                  <th scope="col" className="hidden p-3 font-medium xl:table-cell">Joined</th>
                  <th scope="col" className="p-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                    <td className="p-3">
                      <div className="font-medium text-foreground">{u.fullName ?? "Unnamed user"}</div>
                      <div className="max-w-[260px] truncate text-xs text-muted-foreground">{u.email ?? u.profileKey}</div>
                    </td>
                    <td className="hidden p-3 text-foreground/80 lg:table-cell">{u.phone ?? "Not set"}</td>
                    <td className="p-3"><StatusChip label={u.role.charAt(0) + u.role.slice(1).toLowerCase()} tone="primary" /></td>
                    <td className="p-3"><StatusChip label={u.status.charAt(0) + u.status.slice(1).toLowerCase()} tone={STATUS_TONE[u.status] ?? "neutral"} /></td>
                    <td className="hidden whitespace-nowrap p-3 text-xs text-muted-foreground xl:table-cell">{formatWhen(u.createdAt)}</td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" className="press" onClick={() => setDetailId(u.id)}><Eye className="mr-1 h-4 w-4" aria-hidden />View</Button>
                        <Button size="sm" variant="outline" className="press" onClick={() => openEdit(u)}><Pencil className="mr-1 h-4 w-4" aria-hidden />Edit</Button>
                        <Button size="sm" variant="outline" className="press border-destructive/40 text-destructive" onClick={() => onDelete(u)} disabled={deleteUser.isPending} aria-label={`Delete ${u.fullName ?? u.email ?? "user"}`}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">Page {page + 1} of {Math.max(1, totalPages)}</span>
            <div className="flex gap-2">
              <Button variant="outline" className="press min-h-11" disabled={page === 0 || usersQuery.isFetching} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                <ChevronLeft className="mr-1 h-4 w-4" aria-hidden />Prev
              </Button>
              <Button variant="outline" className="press min-h-11" disabled={page + 1 >= totalPages || usersQuery.isFetching} onClick={() => setPage((p) => p + 1)}>
                Next<ChevronRight className="ml-1 h-4 w-4" aria-hidden />
              </Button>
            </div>
          </div>
        </>
      )}

      <AdminFormSheet
        open={!!editing}
        onOpenChange={(o) => { if (!o) setEditing(null); }}
        title="Edit user"
        description={editing?.email ?? undefined}
        onSubmit={submitEdit}
        saving={updateUser.isPending}
        dirty={editDirty}
      >
        <div className="space-y-2">
          <Label htmlFor="edit-name">Display name</Label>
          <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} autoComplete="off" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-email">Email</Label>
          <Input id="edit-email" type="email" inputMode="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} aria-invalid={!!editEmailErr} />
          {editEmailErr && <p role="alert" className="text-sm text-destructive">{editEmailErr}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-phone">Phone</Label>
          <Input id="edit-phone" type="tel" inputMode="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
        </div>
        <RoleStatusSelects role={editRole} setRole={setEditRole} status={editStatus} setStatus={setEditStatus} allowDeleted prefix="edit" />
        <div className="space-y-1 rounded-2xl border border-border bg-muted/40 p-3">
          <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
            Email verified
            <Switch checked={editEmailVerified} onCheckedChange={setEditEmailVerified} />
          </label>
          <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
            Phone verified
            <Switch checked={editPhoneVerified} onCheckedChange={setEditPhoneVerified} />
          </label>
        </div>
      </AdminFormSheet>

      <AdminFormSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create user"
        description="Leave the password empty and a temporary one is generated for you."
        onSubmit={submitCreate}
        submitLabel="Create user"
        saving={createUser.isPending}
        dirty={!!(createName || createEmail || createPhone || createPassword)}
      >
        <div className="space-y-2">
          <Label htmlFor="create-name">Name (optional)</Label>
          <Input id="create-name" value={createName} onChange={(e) => setCreateName(e.target.value)} autoComplete="off" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-email">Email</Label>
          <Input id="create-email" type="email" inputMode="email" placeholder="e.g. name@example.com" value={createEmail} onChange={(e) => setCreateEmail(e.target.value)} onBlur={() => setCreateTouched(true)} aria-invalid={!!createEmailErr} autoComplete="off" />
          {createEmailErr && <p role="alert" className="text-sm text-destructive">{createEmailErr}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-phone">Phone (optional)</Label>
          <Input id="create-phone" type="tel" inputMode="tel" value={createPhone} onChange={(e) => setCreatePhone(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-password">Password (optional)</Label>
          <Input id="create-password" type="password" autoComplete="new-password" value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} />
          <p className="text-sm text-muted-foreground">If empty, a temporary password is generated and shown once.</p>
        </div>
        <RoleStatusSelects role={createRole} setRole={setCreateRole} status={createStatus} setStatus={setCreateStatus} prefix="create" />
      </AdminFormSheet>

      <Dialog open={!!tempCred} onOpenChange={(o) => { if (!o) setTempCred(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>Share this with the user securely. It is shown only once.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-2xl border border-border bg-muted/40 p-4 text-sm">
            <p className="break-all"><span className="text-muted-foreground">Email: </span>{tempCred?.email}</p>
            <p className="break-all"><span className="text-muted-foreground">Password: </span><span className="select-all font-mono">{tempCred?.password}</span></p>
          </div>
          <DialogFooter>
            <Button className="press min-h-12 sm:min-h-10" onClick={() => setTempCred(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </AdminLayout>
  );
}

function UserDetailPanel({ d, prettyMetadata }: { d: AdminUserFullDetail; prettyMetadata: (raw: string | null | undefined) => string }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-border bg-card p-4">
        <Avatar className="h-16 w-16">
          <AvatarImage src={d.avatarUrl ?? undefined} alt="" />
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initialsOf(d.fullName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground">{d.fullName ?? "Unnamed user"}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {d.parentAdmin && <StatusChip label="Parent admin" tone="warning" />}
            <StatusChip label={d.role} tone="primary" />
            <StatusChip label={d.status} tone={STATUS_TONE[d.status] ?? "neutral"} />
            <StatusChip label={`KYC ${d.kycStatus}`} tone="neutral" />
          </div>
          <p className="mt-2 break-all font-mono text-xs text-muted-foreground">ID: {d.id}</p>
          {d.profileKey && <p className="text-sm text-muted-foreground">@{d.profileKey}</p>}
          {d.adminServiceKeysCsv && <p className="mt-1 text-xs text-muted-foreground">Admin services: <span className="font-mono">{d.adminServiceKeysCsv}</span></p>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DetailBlock title="Contact and login">
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="break-all">{d.email ?? "Not set"}</span>
              {d.email && <Button size="sm" variant="outline" className="press min-h-11" asChild><a href={`mailto:${d.email}`}>Email</a></Button>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span>{d.phone ?? "Not set"}</span>
              {d.phone && <Button size="sm" variant="outline" className="press min-h-11" asChild><a href={`tel:${d.phone.replace(/\s/g, "")}`}>Call</a></Button>}
            </div>
            <BoolRow label="Email verified" value={d.emailVerified} />
            <BoolRow label="Phone verified" value={d.phoneVerified} />
            <div className="flex min-h-9 items-center justify-between gap-4 py-1 text-sm">
              <span className="flex items-center gap-1 text-muted-foreground"><KeyRound className="h-3.5 w-3.5" aria-hidden /> Password set</span>
              <span className={d.passwordSet ? "font-medium text-success" : "text-muted-foreground"}>{d.passwordSet ? "Yes" : "No (OAuth or pending)"}</span>
            </div>
            <div className="flex items-start justify-between gap-4 border-t border-border/60 pt-2 text-sm">
              <span className="text-muted-foreground">Google ID</span>
              <span className="break-all text-right font-mono text-xs">{d.googleId ?? "Not linked"}</span>
            </div>
          </div>
        </DetailBlock>

        <DetailBlock title="Profile">
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">City: </span>{d.city ?? "Not set"}</p>
            <p><span className="text-muted-foreground">Profession: </span>{d.profession ?? "Not set"}</p>
            <p><span className="text-muted-foreground">Blood group: </span>{d.bloodGroup ?? "Not set"}</p>
            <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Bio: </span>{d.bio ?? "Not set"}</p>
            {d.coverImageUrl && <p className="break-all text-xs"><span className="text-muted-foreground">Cover: </span>{d.coverImageUrl}</p>}
          </div>
        </DetailBlock>

        <DetailBlock title="Directory and app settings">
          <BoolRow label="Show phone in app" value={d.settingsShowPhone} />
          <BoolRow label="Show in directory" value={d.settingsShowInDirectory} />
          <BoolRow label="Emergency alerts" value={d.settingsEmergencyAlerts} />
          <BoolRow label="Two-factor flag" value={d.settingsTwoFactorEnabled} />
          <BoolRow label="Login alerts" value={d.settingsLoginAlertsEnabled} />
        </DetailBlock>

        <DetailBlock title="Privacy choices">
          <p className="mb-2 text-xs text-muted-foreground">Admins see the raw values above; these are the member-facing toggles.</p>
          <BoolRow label="Show email" value={d.privacyShowEmail} />
          <BoolRow label="Show blood group" value={d.privacyShowBloodGroup} />
          <BoolRow label="Show phone" value={d.privacyShowPhone} />
          <BoolRow label="Show family" value={d.privacyShowFamilyMembers} />
          <div className="flex min-h-9 items-center justify-between gap-4 py-1 text-sm">
            <span className="text-muted-foreground">Profile visibility</span>
            <span>{d.profileVisibility ?? "Not set"}</span>
          </div>
          <pre className="mt-2 max-h-32 overflow-auto rounded-xl bg-muted p-2 text-xs">{d.servicePrivacyJson ?? "{}"}</pre>
        </DetailBlock>

        <DetailBlock title="Security">
          <BoolRow label="Two-factor" value={d.securityTwoFactorEnabled} />
          <BoolRow label="Login alerts" value={d.securityLoginAlertsEnabled} />
        </DetailBlock>

        <DetailBlock title="Notifications">
          <BoolRow label="Email notifications" value={d.notificationEmailEnabled} />
          <BoolRow label="In-app notifications" value={d.notificationInAppEnabled} />
          <BoolRow label="Security email" value={d.notificationSecurityEmailEnabled} />
        </DetailBlock>

        <DetailBlock title="Timestamps">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Shield className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>Joined: {formatWhen(d.createdAt)}</span>
            <span className="text-muted-foreground">·</span>
            <span>Updated: {formatWhen(d.updatedAt)}</span>
          </div>
        </DetailBlock>

        <DetailBlock title="Metadata (JSON)">
          <pre className="max-h-40 overflow-auto rounded-xl bg-muted p-2 text-xs">{prettyMetadata(d.metadata)}</pre>
        </DetailBlock>
      </div>
    </div>
  );
}
