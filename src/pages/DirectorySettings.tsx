import { useState, useEffect, useRef, useMemo } from "react";
import type React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/error-state";
import { Plus, Save, Eye, EyeOff, Loader2, LayoutList, SlidersHorizontal, Check, Undo2, Link as LinkIcon, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { useAuth } from "@/context/AuthContext";
import { directoryApi, type DirectorySettings, type DirectoryProfileSummary } from "@/lib/api";
import {
  ActionEditorRow,
  SectionCard,
  SettingsSkeleton,
  getDefaultLabel,
  validateAction,
  type ActionRow,
} from "@/components/directory/settings-parts";
import { DirectoryGridCard } from "@/components/directory/directory-parts";
import { getActionHref } from "@/lib/directoryActions";

const toRows = (s: DirectorySettings): ActionRow[] => s.actions.map((a) => ({ type: a.type, label: a.label, value: a.value }));

export default function DirectorySettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: settings, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["directory", "mySettings"],
    queryFn: () => directoryApi.getMySettings(),
  });

  // The member's own real profile powers the live preview (no sample data).
  const meQ = useQuery({
    queryKey: ["directory", "profile", user?.id],
    queryFn: () => directoryApi.get(user!.id),
    enabled: !!user?.id,
  });

  const [visible, setVisible] = useState(true);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const hydratedRef = useRef(false);

  // Hydrate the form from the server exactly once. Re-seeding on every refetch
  // would throw away edits the user is in the middle of making.
  useEffect(() => {
    if (!settings || hydratedRef.current) return;
    hydratedRef.current = true;
    setVisible(settings.visible);
    setActions(toRows(settings));
    setDirty(false);
  }, [settings]);

  // Warn before leaving the page with unsaved edits (browser / tab close).
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const afterSaved = (saved: DirectorySettings) => {
    queryClient.setQueryData(["directory", "mySettings"], saved);
    // Refresh the directory list/detail so the change is visible immediately.
    void queryClient.invalidateQueries({ queryKey: ["directory", "members"] });
    void queryClient.invalidateQueries({ queryKey: ["directory", "profile"] });
  };

  const saveMutation = useMutation({
    mutationFn: (data: DirectorySettings) => directoryApi.updateMySettings(data),
    onSuccess: (saved) => {
      // Trust the server's normalised response (it drops blanks and renumbers
      // sortOrder) so the form shows exactly what was persisted.
      setVisible(saved.visible);
      setActions(toRows(saved));
      setDirty(false);
      afterSaved(saved);
      toast({ title: "Settings saved", description: "Your directory preferences have been updated." });
    },
    onError: (err: unknown) => {
      toast({ title: "Could not save", description: friendlyErrorText(err), variant: "destructive" });
    },
  });

  // Visibility saves immediately; the last saved buttons are re-sent so unsaved edits are not persisted by accident.
  const visibilityMutation = useMutation({
    mutationFn: (next: boolean) =>
      directoryApi.updateMySettings({ visible: next, actions: settings?.actions ?? [] }),
    onMutate: (next) => {
      const previous = visible;
      setVisible(next);
      return { previous };
    },
    onSuccess: (saved) => {
      afterSaved(saved);
      toast({
        title: saved.visible ? "You are visible in the directory" : "You are hidden from the directory",
      });
    },
    onError: (err, _next, ctx) => {
      setVisible(ctx?.previous ?? true);
      toast({ title: "Could not change visibility", description: friendlyErrorText(err), variant: "destructive" });
    },
  });

  const invalidRows = actions.filter((a) => a.value.trim() && !validateAction(a));
  const saving = saveMutation.isPending;

  const handleSave = () => {
    if (invalidRows.length > 0) {
      toast({
        title: "Check your action buttons",
        description: "One or more entries are not valid for the selected type.",
        variant: "destructive",
      });
      return;
    }
    saveMutation.mutate({
      visible,
      actions: actions
        .filter((a) => a.value.trim())
        .map((a, i) => ({ type: a.type, label: a.label.trim() || getDefaultLabel(a.type), value: a.value.trim(), sortOrder: i })),
    });
  };

  const discard = () => {
    if (!settings) return;
    setActions(toRows(settings));
    setDirty(false);
  };

  const edit = (next: ActionRow[]) => {
    setActions(next);
    setDirty(true);
  };
  const addAction = () => edit([...actions, { type: "CALL", label: "Call", value: "" }]);
  const removeAction = (i: number) => edit(actions.filter((_, idx) => idx !== i));
  const updateAction = (i: number, field: keyof ActionRow, value: string) => {
    const updated = [...actions];
    updated[i] = { ...updated[i], [field]: value };
    if (field === "type") updated[i].label = getDefaultLabel(value);
    edit(updated);
  };
  const moveAction = (from: number, to: number) => {
    if (to < 0 || to >= actions.length) return;
    const updated = [...actions];
    const [item] = updated.splice(from, 1);
    updated.splice(to, 0, item);
    edit(updated);
  };

  // Preview built from the member's real data plus the buttons currently being edited.
  const previewActions = useMemo(
    () =>
      actions
        .filter((a) => a.value.trim() && validateAction(a))
        .map((a, i) => ({ type: a.type, label: a.label.trim() || getDefaultLabel(a.type), value: a.value.trim(), sortOrder: i })),
    [actions],
  );
  const preview: DirectoryProfileSummary | null = meQ.data
    ? { userId: meQ.data.userId, fullName: meQ.data.fullName, photoUrl: meQ.data.photoUrl, city: meQ.data.city, actions: previewActions }
    : null;
  const previewLinks = previewActions.filter((a) => !["CALL", "WHATSAPP", "EMAIL"].includes(a.type));

  const saveButton = (
    <Button
      type="button"
      onClick={handleSave}
      disabled={!dirty || invalidRows.length > 0 || saving}
      className="press min-h-12 w-full gap-2"
    >
      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : dirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
      {saving ? "Saving" : dirty ? "Save changes" : "All changes saved"}
    </Button>
  );

  if (isLoading) {
    return (
      <AppLayout title="Directory settings" backTo="/directory">
        <SettingsSkeleton />
      </AppLayout>
    );
  }

  if (isError || !settings) {
    return (
      <AppLayout title="Directory settings" backTo="/directory">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

  return (
    <AppLayout title="Directory settings" backTo="/directory">
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        {/* Visibility */}
        <SectionCard
          title="Show me in the directory"
          icon={visible ? Eye : EyeOff}
          tone={visible ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}
          description={
            visible
              ? "Other members can find your profile and use your buttons."
              : "You will not appear in the member list."
          }
          action={
            <div className="flex h-11 min-w-11 items-center justify-center gap-2">
              {visibilityMutation.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
              <Switch
                checked={visible}
                disabled={visibilityMutation.isPending || saving}
                aria-label="Show me in the directory"
                onCheckedChange={(v) => visibilityMutation.mutate(v)}
              />
            </div>
          }
          style={stagger(0)}
        >
          <p role="status" aria-live="polite" className="text-sm font-medium">
            {visible ? "Visible in the directory" : "Hidden from the directory"}
          </p>
        </SectionCard>

        {/* Preview */}
        <SectionCard
          title="How your card looks"
          icon={LayoutList}
          tone="bg-accent/10 text-accent"
          description="Updates as you edit. This is your real profile."
          style={stagger(1)}
        >
          {meQ.isLoading ? (
            <div className="mx-auto h-44 w-full max-w-[220px] skeleton-shimmer rounded-2xl" role="status" aria-label="Loading preview" />
          ) : meQ.isError ? (
            <ErrorState compact error={meQ.error} onRetry={() => void meQ.refetch()} retrying={meQ.isRefetching} />
          ) : preview ? (
            <div className="mx-auto max-w-[240px]">
              <DirectoryGridCard member={preview} />
              {!visible && (
                <p className="mt-2 text-center text-xs text-muted-foreground">Hidden right now, others will not see this card.</p>
              )}
              {previewLinks.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {previewLinks.map((l, i) => (
                    <li key={i}>
                      <a
                        href={getActionHref(l)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="press flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <LinkIcon className="h-4 w-4 text-primary" />
                        <span className="min-w-0 flex-1 truncate">{l.label}</span>
                        <ExternalLink className="h-4 w-4 text-muted-foreground" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </SectionCard>

        {/* Action buttons */}
        <SectionCard
          title="Contact buttons"
          icon={SlidersHorizontal}
          description="Choose how members can reach you: call, WhatsApp, email or a link. Use the arrows to change the order."
          style={stagger(2)}
        >
          <div className="space-y-3">
            {actions.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No buttons yet. Add one so members can contact you.
              </p>
            )}
            {actions.map((action, index) => (
              <ActionEditorRow
                key={index}
                index={index}
                total={actions.length}
                action={action}
                onChange={(field, value) => updateAction(index, field, value)}
                onMove={(to) => moveAction(index, to)}
                onRemove={() => removeAction(index)}
              />
            ))}
            <Button type="button" variant="outline" className="press min-h-12 w-full gap-2 border-dashed" onClick={addAction}>
              <Plus className="h-4 w-4" />
              Add a button
            </Button>
          </div>

          <div className="mt-5 space-y-2">
            {saveButton}
            {dirty && !saving && (
              <Button type="button" variant="ghost" className="press min-h-11 w-full gap-2" onClick={discard}>
                <Undo2 className="h-4 w-4" />
                Discard changes
              </Button>
            )}
          </div>
        </SectionCard>
      </div>
    </AppLayout>
  );
}
