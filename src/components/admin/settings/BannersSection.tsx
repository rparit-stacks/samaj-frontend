import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GalleryHorizontal, ImageOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminCloudApi, adminSettingsApi, type CmsMobileBannerDto } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { AdminFormSheet } from "@/components/admin/kit/AdminFormSheet";
import { AdminFileField } from "@/components/admin/kit/AdminFileField";
import { StatusChip } from "@/components/admin/kit/StatusChip";

const MAX_BANNERS = 5;

type BannerForm = Partial<CmsMobileBannerDto>;

export function BannersSection({ banners }: { banners: CmsMobileBannerDto[] }) {
  const qc = useQueryClient();
  const location = useLocation();
  const sectionRef = useRef<HTMLElement>(null);
  const { confirm, confirmDialog } = useConfirm();
  const [highlight, setHighlight] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState<BannerForm | null>(null);
  const [initial, setInitial] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Scroll to and briefly highlight this section when opened via /admin/settings#banners.
  useEffect(() => {
    if (location.hash !== "#banners") return;
    const t = window.setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setHighlight(true);
    }, 80);
    const off = window.setTimeout(() => setHighlight(false), 2400);
    return () => { window.clearTimeout(t); window.clearTimeout(off); };
  }, [location.hash, location.key]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "settings"] });
    qc.invalidateQueries({ queryKey: ["banners", "active"] });
  };

  const closeSheet = () => { setSheetOpen(false); setForm(null); setEditingId(null); };

  const createMutation = useMutation({
    mutationFn: (data: Parameters<typeof adminSettingsApi.createBanner>[0]) => adminSettingsApi.createBanner(data),
    onSuccess: () => { toast.success("Banner added"); closeSheet(); refresh(); },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CmsMobileBannerDto> }) => adminSettingsApi.updateBanner(id, data),
    onSuccess: (_d, vars) => {
      toast.success(vars.data.active !== undefined && Object.keys(vars.data).length === 1 ? "Banner visibility updated" : "Banner updated");
      if (editingId) closeSheet();
      refresh();
    },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminSettingsApi.deleteBanner(id),
    onSuccess: () => { toast.success("Banner deleted"); refresh(); },
    onError: (err) => toast.error(friendlyErrorText(err)),
  });

  const limitReached = banners.length >= MAX_BANNERS;

  const openCreate = () => {
    const f: BannerForm = {
      title: "", imageUrl: "", redirectType: "INTERNAL", redirectTarget: "",
      displayOrder: banners.reduce((m, b) => Math.max(m, b.displayOrder), 0) + 1,
    };
    setForm(f); setInitial(JSON.stringify(f)); setEditingId(null); setImageError(false); setSheetOpen(true);
  };

  const openEdit = (b: CmsMobileBannerDto) => {
    setForm(b); setInitial(JSON.stringify(b)); setEditingId(b.id); setImageError(false); setSheetOpen(true);
  };

  const save = () => {
    if (!form) return;
    if (!form.imageUrl) { setImageError(true); return; }
    if (form.redirectType === "EXTERNAL" && form.redirectTarget && !/^https?:\/\//i.test(form.redirectTarget)) {
      toast.error("External links must start with https://");
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: form });
    } else {
      createMutation.mutate({
        title: form.title ?? "",
        imageUrl: form.imageUrl,
        redirectType: form.redirectType ?? "INTERNAL",
        redirectTarget: form.redirectTarget ?? "",
        displayOrder: form.displayOrder ?? 0,
      });
    }
  };

  const remove = async (b: CmsMobileBannerDto) => {
    const ok = await confirm({
      title: "Delete this banner?",
      description: "It will disappear from the homepage right away. This cannot be undone.",
      confirmLabel: "Delete banner",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(b.id);
  };

  const move = async (index: number, dir: -1 | 1) => {
    const a = banners[index];
    const b = banners[index + dir];
    if (!a || !b) return;
    const orderA = a.displayOrder;
    const orderB = b.displayOrder === a.displayOrder ? a.displayOrder + dir : b.displayOrder;
    setBusyId(a.id);
    try {
      await adminSettingsApi.updateBanner(a.id, { displayOrder: orderB });
      await adminSettingsApi.updateBanner(b.id, { displayOrder: orderA });
    } catch (err) {
      toast.error(friendlyErrorText(err));
    } finally {
      setBusyId(null);
      refresh();
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <section
      id="banners"
      ref={sectionRef}
      aria-labelledby="banners-title"
      className={cn(
        "scroll-mt-[calc(var(--admin-header-h,3.5rem)+0.75rem)] rounded-2xl border bg-card p-4 shadow-sm transition-shadow duration-500 sm:p-5",
        highlight ? "border-primary ring-4 ring-primary/20" : "border-border",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <GalleryHorizontal className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 id="banners-title" className="text-lg font-bold text-foreground">Homepage banners</h2>
            <p className="text-sm text-muted-foreground">
              These slide on the member homepage. Add, replace or delete up to {MAX_BANNERS} banners.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
          <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold" aria-live="polite">
            {banners.length} of {MAX_BANNERS} used
          </span>
          <Button type="button" onClick={openCreate} disabled={limitReached} className="press min-h-11">
            <Plus className="mr-2 h-4 w-4" aria-hidden /> Add banner
          </Button>
        </div>
      </div>

      {limitReached && (
        <p role="status" className="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          All {MAX_BANNERS} banner slots are in use. Delete a banner, or edit one to replace its image, before adding another.
        </p>
      )}

      <div className="mt-4">
        {banners.length === 0 ? (
          <EmptyState
            icon={<GalleryHorizontal className="h-8 w-8 text-primary" />}
            title="No homepage banners yet"
            description="Members will not see a banner carousel until you add at least one."
            action={{ label: "Add first banner", onClick: openCreate }}
            className="py-8"
          />
        ) : (
          <ul className="space-y-3">
            {banners.map((banner, idx) => (
              <li key={banner.id} className="rounded-2xl border border-border bg-background p-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="aspect-[16/7] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
                    {banner.imageUrl ? (
                      <img src={banner.imageUrl} alt={banner.title || `Banner ${idx + 1}`} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-6 w-6" aria-hidden /></div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-semibold text-foreground">{banner.title || `Banner ${idx + 1}`}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {banner.redirectTarget ? `${banner.redirectType === "EXTERNAL" ? "Opens" : "Goes to"} ${banner.redirectTarget}` : "No link"}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <StatusChip label={banner.active ? "Visible" : "Hidden"} tone={banner.active ? "success" : "neutral"} />
                      <span className="text-xs text-muted-foreground">Position {idx + 1}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                  <label className="mr-auto flex min-h-11 items-center gap-2 text-sm">
                    <Switch
                      checked={banner.active}
                      disabled={updateMutation.isPending}
                      onCheckedChange={(checked) => updateMutation.mutate({ id: banner.id, data: { active: checked } })}
                      aria-label={`Show banner ${idx + 1} on homepage`}
                    />
                    Show on homepage
                  </label>
                  {busyId === banner.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Reordering" />}
                  <Button type="button" variant="outline" className="press h-11 w-11 p-0" disabled={idx === 0 || !!busyId} onClick={() => move(idx, -1)} aria-label={`Move banner ${idx + 1} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" className="press h-11 w-11 p-0" disabled={idx === banners.length - 1 || !!busyId} onClick={() => move(idx, 1)} aria-label={`Move banner ${idx + 1} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" className="press min-h-11" onClick={() => openEdit(banner)}>
                    <Pencil className="mr-2 h-4 w-4" aria-hidden /> Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="press h-11 w-11 p-0 text-destructive"
                    disabled={deleteMutation.isPending}
                    onClick={() => remove(banner)}
                    aria-label={`Delete banner ${idx + 1}`}
                  >
                    {deleteMutation.isPending && deleteMutation.variables === banner.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AdminFormSheet
        open={sheetOpen}
        onOpenChange={(o) => { if (!o) closeSheet(); else setSheetOpen(true); }}
        title={editingId ? "Edit banner" : "Add banner"}
        description={editingId ? "Change the image or link. Uploading a new image replaces the old one." : "Upload an image and choose where it should lead."}
        onSubmit={save}
        submitLabel={editingId ? "Save changes" : "Add banner"}
        saving={saving}
        dirty={!!form && JSON.stringify(form) !== initial}
      >
        {form && (
          <>
            <div>
              <AdminFileField
                id="banner-image"
                label="Banner image"
                required
                kind="image"
                helper="Wide images (about 16:7) look best."
                value={form.imageUrl}
                onUpload={async (file) => (await adminCloudApi.uploadToFolder("cms-banners", file)).url}
                onChange={(url) => { setForm({ ...form, imageUrl: url }); if (url) setImageError(false); }}
              />
              {imageError && <p role="alert" className="mt-2 text-sm text-destructive">Please upload a banner image.</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-title">Title (optional)</Label>
              <Input id="banner-title" value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Annual gathering 2027" />
              <p className="text-sm text-muted-foreground">Used as the image description for accessibility.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-type">Link type (optional)</Label>
              <Select value={form.redirectType} onValueChange={(v) => setForm({ ...form, redirectType: v as "INTERNAL" | "EXTERNAL" })}>
                <SelectTrigger id="banner-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INTERNAL">Page inside the app</SelectItem>
                  <SelectItem value="EXTERNAL">External website</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="banner-target">{form.redirectType === "EXTERNAL" ? "Website address" : "App page path"} (optional)</Label>
              <Input
                id="banner-target"
                inputMode="url"
                value={form.redirectTarget ?? ""}
                onChange={(e) => setForm({ ...form, redirectTarget: e.target.value })}
                placeholder={form.redirectType === "EXTERNAL" ? "e.g. https://example.org/event" : "e.g. /events"}
              />
              <p className="text-sm text-muted-foreground">Leave empty if the banner should not be tappable.</p>
            </div>
          </>
        )}
      </AdminFormSheet>
      {confirmDialog}
    </section>
  );
}
