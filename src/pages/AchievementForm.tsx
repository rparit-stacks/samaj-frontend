import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { LayoutTemplate, ListPlus, Loader2, Plus, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { achieversApi, type AchievementFieldItem, type AchievementFieldType } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { friendlyErrorText } from "@/lib/errors";
import { PhotoUploadTile } from "@/components/achievements/PhotoUploadTile";

const FIELD_TYPES: { id: AchievementFieldType; label: string }[] = [
  { id: "TEXT", label: "Short text" },
  { id: "LONG_TEXT", label: "Long text" },
  { id: "DATE", label: "Date" },
  { id: "LINK", label: "Link" },
  { id: "IMAGE", label: "Photo" },
];
const HEADLINE_MAX = 200;
const LONG_MAX = 2000;

function newField(partial?: Partial<AchievementFieldItem>): AchievementFieldItem {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    type: partial?.type ?? "TEXT",
    label: partial?.label ?? "",
    value: partial?.value ?? "",
  };
}

const defaultFields = () => [
  newField({ type: "IMAGE", label: "Photo" }),
  newField({ type: "LONG_TEXT", label: "Description" }),
  newField({ type: "DATE", label: "Date of achievement" }),
];

const snapshotOf = (headline: string, fields: AchievementFieldItem[]) =>
  JSON.stringify([headline, fields.map((f) => [f.type, f.label, f.value])]);

function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} role="alert" className="text-sm text-destructive">{message}</p> : null;
}

export default function AchievementForm() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const keyboardInset = useKeyboardInset();
  const [headline, setHeadline] = useState("");
  const [fields, setFields] = useState<AchievementFieldItem[]>(defaultFields);
  const [submitted, setSubmitted] = useState(false);
  const [uploadsBusy, setUploadsBusy] = useState<Set<string>>(new Set());
  const initial = useRef(snapshotOf("", []));
  const done = useRef(false);

  useEffect(() => {
    initial.current = snapshotOf("", defaultFields());
    // Field ids are random but the snapshot ignores them, so this only runs once.
  }, []);

  const templatesQuery = useQuery({
    queryKey: ["achievers", "field-templates"],
    queryFn: achieversApi.fieldTemplates,
  });
  const templates = templatesQuery.data ?? [];

  const dirty = !done.current && snapshotOf(headline, fields) !== initial.current;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const createMutation = useMutation({
    mutationFn: () =>
      achieversApi.create({
        headline: headline.trim(),
        fields: fields
          .filter((f) => f.value.trim())
          .map((f) => ({ ...f, label: f.label.trim(), type: f.type.toUpperCase(), value: f.value.trim() })),
      }),
    onSuccess: (res) => {
      done.current = true;
      toast.success("Submitted for review", { description: "An admin will review it before it is published." });
      qc.invalidateQueries({ queryKey: ["achievers"] });
      navigate(`/achievements/${res.id}`, { replace: true });
    },
    onError: (e) => toast.error("Could not submit", { description: friendlyErrorText(e) }),
  });

  const applyTemplate = useCallback(
    async (templateId: string) => {
      const t = templates.find((x) => x.id === templateId);
      if (!t) return;
      let raw: Array<{ type?: string; label?: string }>;
      try {
        raw = JSON.parse(t.schemaJson);
      } catch (err) {
        console.warn("Bad achievement template", err);
        toast.error("This template could not be read.");
        return;
      }
      if (!Array.isArray(raw) || raw.length === 0) {
        toast.error("This template has no fields.");
        return;
      }
      if (fields.some((f) => f.value.trim())) {
        const ok = await confirm({
          title: "Replace your fields?",
          description: "Using a template replaces the fields below and clears what you entered in them.",
          confirmLabel: "Use template",
        });
        if (!ok) return;
      }
      setFields(raw.map((row) => newField({ type: (row.type as AchievementFieldType) || "TEXT", label: row.label || "Detail", value: "" })));
      toast.info(`Loaded template: ${t.name}`);
    },
    [templates, fields, confirm],
  );

  const updateField = (id: string, patch: Partial<AchievementFieldItem>) =>
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const removeField = (id: string) => setFields((prev) => (prev.length <= 1 ? prev : prev.filter((f) => f.id !== id)));
  const setBusy = useCallback(
    (id: string) => (busy: boolean) =>
      setUploadsBusy((prev) => {
        if (prev.has(id) === busy) return prev;
        const next = new Set(prev);
        if (busy) next.add(id);
        else next.delete(id);
        return next;
      }),
    [],
  );

  const errors = useMemo(() => {
    const e: { headline?: string; fields: Record<string, string>; general?: string } = { fields: {} };
    const h = headline.trim();
    if (!h) e.headline = "Enter a short headline.";
    else if (h.length < 3) e.headline = "The headline must be at least 3 characters.";
    fields.forEach((f) => {
      if (!f.label.trim()) e.fields[f.id] = "Give this field a name.";
      else if (f.type === "LINK" && f.value.trim() && !isHttpUrl(f.value.trim())) e.fields[f.id] = "Enter a full link starting with https://";
    });
    if (!fields.some((f) => f.value.trim())) e.general = "Add at least one detail, such as a photo or a description.";
    return e;
  }, [headline, fields]);

  const hasErrors = !!errors.headline || !!errors.general || Object.keys(errors.fields).length > 0;
  const uploading = uploadsBusy.size > 0;
  const submitting = createMutation.isPending;

  const handleSubmit = () => {
    setSubmitted(true);
    if (uploading) {
      toast.error("Please wait for the photo to finish uploading.");
      return;
    }
    if (hasErrors) {
      toast.error("Please fix the highlighted fields.");
      document.getElementById(errors.headline ? "ach-headline" : "ach-fields")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    createMutation.mutate();
  };

  const handleCancel = async () => {
    if (dirty && !(await confirm({ title: "Discard this achievement?", description: "What you entered will be lost.", confirmLabel: "Discard", destructive: true }))) return;
    done.current = true;
    navigate("/achievements");
  };

  return (
    <AppLayout title="Add achievement">
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-48 md:p-6 md:pb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary/20 text-secondary-foreground" aria-hidden>
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight">Share an achievement</h1>
            <p className="text-sm text-muted-foreground">An admin reviews it before it goes live.</p>
          </div>
        </div>

        {templates.length > 0 && (
          <section className="space-y-2 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
            <Label htmlFor="ach-template" className="flex items-center gap-2">
              <LayoutTemplate className="h-4 w-4 text-primary" aria-hidden /> Start from a template (optional)
            </Label>
            <Select onValueChange={(v) => applyTemplate(v)}>
              <SelectTrigger id="ach-template">
                <SelectValue placeholder="Choose a ready-made layout" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
        )}

        <section className="space-y-2 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
          <Label htmlFor="ach-headline">Headline</Label>
          <Input
            id="ach-headline"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. State-level chess champion 2027"
            maxLength={HEADLINE_MAX}
            aria-invalid={submitted && !!errors.headline}
            aria-describedby="ach-headline-help"
          />
          <div className="flex items-start justify-between gap-3">
            <div id="ach-headline-help" className="text-sm">
              {submitted && errors.headline ? (
                <p role="alert" className="text-destructive">{errors.headline}</p>
              ) : (
                <p className="text-muted-foreground">Shown in lists and on the home screen.</p>
              )}
            </div>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground" aria-live="polite">{headline.length}/{HEADLINE_MAX}</span>
          </div>
        </section>

        <section id="ach-fields" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Details</h2>
            <Button type="button" variant="outline" className="press min-h-11 gap-2" onClick={() => setFields((p) => [...p, newField()])}>
              <Plus className="h-4 w-4" aria-hidden /> Add field
            </Button>
          </div>
          {submitted && errors.general && <p role="alert" className="text-sm text-destructive">{errors.general}</p>}

          {fields.map((f, idx) => {
            const err = submitted ? errors.fields[f.id] : undefined;
            const idBase = `ach-f-${f.id}`;
            return (
              <div key={f.id} className="space-y-5 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                    <ListPlus className="h-4 w-4" aria-hidden /> Field {idx + 1}
                  </p>
                  <button
                    type="button"
                    aria-label={`Remove field ${idx + 1}`}
                    onClick={() => removeField(f.id)}
                    disabled={fields.length <= 1}
                    className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`${idBase}-label`}>Field name</Label>
                    <Input
                      id={`${idBase}-label`}
                      value={f.label}
                      onChange={(e) => updateField(f.id, { label: e.target.value })}
                      placeholder="e.g. Description"
                      maxLength={80}
                      aria-invalid={!!err}
                      aria-describedby={err ? `${idBase}-err` : undefined}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${idBase}-type`}>Type</Label>
                    <Select value={f.type.toUpperCase()} onValueChange={(v) => updateField(f.id, { type: v, value: v === f.type.toUpperCase() ? f.value : "" })}>
                      <SelectTrigger id={`${idBase}-type`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map((t) => (
                          <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`${idBase}-value`}>{f.type.toUpperCase() === "IMAGE" ? "Photo (optional)" : "Content (optional)"}</Label>
                  {f.type.toUpperCase() === "IMAGE" ? (
                    <PhotoUploadTile id={`${idBase}-value`} value={f.value} onChange={(url) => updateField(f.id, { value: url })} onBusyChange={setBusy(f.id)} />
                  ) : f.type.toUpperCase() === "LONG_TEXT" ? (
                    <>
                      <Textarea
                        id={`${idBase}-value`}
                        value={f.value}
                        onChange={(e) => updateField(f.id, { value: e.target.value })}
                        rows={5}
                        maxLength={LONG_MAX}
                        placeholder="Tell the story in a few lines"
                      />
                      <p className="text-right text-sm tabular-nums text-muted-foreground" aria-live="polite">{f.value.length}/{LONG_MAX}</p>
                    </>
                  ) : f.type.toUpperCase() === "DATE" ? (
                    <Input id={`${idBase}-value`} type="date" value={f.value} onChange={(e) => updateField(f.id, { value: e.target.value })} />
                  ) : (
                    <Input
                      id={`${idBase}-value`}
                      type={f.type.toUpperCase() === "LINK" ? "url" : "text"}
                      inputMode={f.type.toUpperCase() === "LINK" ? "url" : undefined}
                      value={f.value}
                      onChange={(e) => updateField(f.id, { value: e.target.value })}
                      placeholder={f.type.toUpperCase() === "LINK" ? "https://example.com" : "e.g. National level"}
                      aria-invalid={!!err}
                    />
                  )}
                  <FieldError id={`${idBase}-err`} message={err} />
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <div
        className="fixed inset-x-0 z-40 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur md:sticky md:bottom-0 md:inset-x-auto md:px-6"
        style={{ bottom: keyboardInset > 0 ? 0 : "calc(3.75rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex max-w-2xl gap-3">
          <Button type="button" variant="outline" className="press h-12 flex-1" onClick={handleCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" className="press h-12 flex-[2] gap-2" onClick={handleSubmit} disabled={submitting || uploading}>
            {(submitting || uploading) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {submitting ? "Submitting" : uploading ? "Uploading photo" : "Submit for review"}
          </Button>
        </div>
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
