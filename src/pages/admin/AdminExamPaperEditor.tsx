import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Layers,
  ListChecks,
  Plus,
  Trash2,
  Save,
  Loader2,
  FileQuestion,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { adminExamApi, type AdminExamCreateRequest } from "@/lib/api";
import { AdminExamDocuments } from "@/components/admin/AdminExamDocuments";
import { toast } from "sonner";
import { friendlyErrorText } from "@/lib/errors";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { AdminFormSkeleton, AdminPageHeader } from "@/components/admin/kit";
import { cn } from "@/lib/utils";
import { validateExamPaper } from "@/lib/examPaperZod";
import type {
  ExamPaperCustomField,
  ExamPaperDocument,
  ExamPaperOption,
  ExamPaperQuestion,
  ExamPaperSection,
  ExamQuestionType,
} from "@/types/examPaper";
import {
  EXAM_QUESTION_TYPES,
  emptyPaper,
  newQuestion,
  newSection,
  defaultOptionsForType,
} from "@/types/examPaper";

/** Browser autocomplete suggestions — admins can type any exam category. */
const EXAM_TYPE_SUGGESTIONS = ["UPSC", "SSC", "Banking", "State PSC", "Railway", "Defence", "Teaching", "Scholarship"];

function sanitizePaper(doc: ExamPaperDocument): ExamPaperDocument {
  return {
    ...doc,
    sections: doc.sections.map((s) => ({
      ...s,
      customFields: (s.customFields ?? []).filter((r) => r.key.trim() && r.value.trim()),
      questions: s.questions.map((q) => ({
        ...q,
        customFields: (q.customFields ?? []).filter((r) => r.key.trim() && r.value.trim()),
      })),
    })),
  };
}

function CustomFieldsEditor({
  label,
  rows,
  onChange,
}: {
  label: string;
  rows: ExamPaperCustomField[];
  onChange: (next: ExamPaperCustomField[]) => void;
}) {
  const list = rows.length ? rows : [{ key: "", value: "" }];
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="press min-h-11 text-xs"
          onClick={() => onChange([...list, { key: "", value: "" }])}
        >
          <Plus className="h-3 w-3 mr-1" />
          Add field
        </Button>
      </div>
      {list.map((row, i) => (
        <div key={i} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            placeholder="Field name" aria-label="Field name"
            value={row.key}
            onChange={(e) => {
              const next = [...list];
              next[i] = { ...next[i], key: e.target.value };
              onChange(next);
            }}
            className="h-9 text-sm bg-white"
          />
          <Input
            placeholder="Value" aria-label="Field value"
            value={row.value}
            onChange={(e) => {
              const next = [...list];
              next[i] = { ...next[i], value: e.target.value };
              onChange(next);
            }}
            className="h-9 text-sm bg-white"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-destructive"
            onClick={() => onChange(list.filter((_, j) => j !== i))}
 aria-label="Remove field"
            disabled={list.length <= 1 && !row.key && !row.value}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

export default function AdminExamPaperEditor() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { confirm, confirmDialog } = useConfirm();
  const queryClient = useQueryClient();
  const isNew = !examId || examId === "new";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("");
  const [notificationDate, setNotificationDate] = useState("");
  const [lastDate, setLastDate] = useState("");
  const [examDate, setExamDate] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [expired, setExpired] = useState(false);
  const [paper, setPaper] = useState<ExamPaperDocument>(() => emptyPaper());
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const { data: existing, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "exams", "one", examId],
    queryFn: () => adminExamApi.get(examId!),
    enabled: !isNew && !!examId,
  });

  useEffect(() => {
    if (!isNew) return;
    setTitle("");
    setDescription("");
    setType("");
    setNotificationDate("");
    setLastDate("");
    setExamDate("");
    setEligibility("");
    setApplyUrl("");
    setExpired(false);
    setPaper(emptyPaper());
    setOpenSections({});
  }, [isNew]);

  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title);
    setDescription(existing.description);
    setType(existing.type);
    setNotificationDate(existing.notificationDate ?? "");
    setLastDate(existing.lastDate ?? "");
    setExamDate(existing.examDate ?? "");
    setEligibility(existing.eligibility ?? "");
    setApplyUrl(existing.applyUrl ?? "");
    setExpired(existing.expired);
    if (existing.paper && typeof existing.paper === "object" && "sections" in existing.paper) {
      setPaper(existing.paper as ExamPaperDocument);
    } else {
      setPaper(emptyPaper());
    }
  }, [existing]);

  useEffect(() => {
    if (!paper.sections.length) return;
    setOpenSections((prev) => {
      const next = { ...prev };
      for (const s of paper.sections) {
        if (next[s.id] === undefined) next[s.id] = true;
      }
      return next;
    });
  }, [paper.sections]);

  // Unsaved-changes tracking: compare a JSON snapshot of the form with the last loaded/saved one.
  const [showErrors, setShowErrors] = useState(false);
  const [baseline, setBaseline] = useState<string | null>(null);
  const awaitBaseline = useRef(true);
  const snapshot = useMemo(
    () => JSON.stringify({ title, description, type, notificationDate, lastDate, examDate, eligibility, applyUrl, expired, paper }),
    [title, description, type, notificationDate, lastDate, examDate, eligibility, applyUrl, expired, paper],
  );
  useEffect(() => { awaitBaseline.current = true; }, [isNew, existing]);
  useEffect(() => {
    if (awaitBaseline.current && (isNew || existing)) {
      awaitBaseline.current = false;
      setBaseline(snapshot);
    }
  }, [snapshot, isNew, existing]);
  const dirty = baseline !== null && snapshot !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const goBack = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "Discard unsaved changes?",
        description: "You have changes that have not been saved. If you leave now they will be lost.",
        confirmLabel: "Discard and leave",
        cancelLabel: "Keep editing",
        destructive: true,
      });
      if (!ok) return;
    }
    navigate("/admin/exams");
  };

  const createMutation = useMutation({
    mutationFn: (body: AdminExamCreateRequest) => adminExamApi.create(body),
    onSuccess: (row) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "exams"] });
      toast.success("Exam created. You can now attach PDF documents.");
      setBaseline(snapshot);
      navigate(`/admin/exams/${row.id}/edit`, { replace: true });
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const updateMutation = useMutation({
    mutationFn: (body: Parameters<typeof adminExamApi.update>[1]) =>
      adminExamApi.update(examId!, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "exams"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "exams", "one", examId] });
      toast.success("Changes saved");
      setBaseline(snapshot);
    },
    onError: (e) => toast.error(friendlyErrorText(e)),
  });

  const metaValid = useMemo(
    () => title.trim().length > 0 && description.trim().length > 0 && type.trim().length > 0,
    [title, description, type]
  );

  const urlInvalid = applyUrl.trim().length > 0 && !/^https?:\/\//i.test(applyUrl.trim());

  const buildPayload = (cleaned: ExamPaperDocument): AdminExamCreateRequest => ({
    title: title.trim(),
    description: description.trim(),
    type: type.trim(),
    notificationDate: notificationDate || undefined,
    lastDate: lastDate || undefined,
    examDate: examDate || undefined,
    eligibility: eligibility.trim() || undefined,
    applyUrl: applyUrl.trim() || undefined,
    expired,
    paper: cleaned,
  });

  const handleSave = () => {
    setShowErrors(true);
    if (!metaValid) {
      toast.error("Title, description and exam type are required.");
      return;
    }
    if (urlInvalid) {
      toast.error("Application link must start with http:// or https://");
      return;
    }
    const cleaned = sanitizePaper(paper);
    const paperErr = validateExamPaper(cleaned);
    if (paperErr) {
      toast.error(paperErr);
      return;
    }
    const body = buildPayload(cleaned);
    if (isNew) {
      createMutation.mutate(body);
    } else {
      updateMutation.mutate({
        title: body.title,
        description: body.description,
        type: body.type,
        notificationDate: body.notificationDate,
        lastDate: body.lastDate,
        examDate: body.examDate,
        eligibility: body.eligibility,
        applyUrl: body.applyUrl,
        expired: body.expired,
        paper: body.paper,
      });
    }
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= paper.sections.length) return;
    const next = [...paper.sections];
    [next[index], next[j]] = [next[j], next[index]];
    setPaper({ ...paper, sections: next });
  };

  const updateSection = (id: string, patch: Partial<ExamPaperSection>) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const removeSection = async (id: string) => {
    const sec = paper.sections.find((s) => s.id === id);
    if (sec && (sec.questions.length > 0 || sec.title.trim())) {
      const ok = await confirm({
        title: "Remove this section?",
        description: sec.questions.length > 0
          ? `The section and its ${sec.questions.length} question${sec.questions.length === 1 ? "" : "s"} will be removed from the paper. You still need to save to apply this.`
          : "The section will be removed from the paper. You still need to save to apply this.",
        confirmLabel: "Remove section",
        destructive: true,
      });
      if (!ok) return;
    }
    setPaper({ ...paper, sections: paper.sections.filter((s) => s.id !== id) });
  };

  const addSection = () => {
    const s = newSection();
    setPaper({ ...paper, sections: [...paper.sections, s] });
    setOpenSections((o) => ({ ...o, [s.id]: true }));
  };

  const moveQuestion = (sectionId: string, qIndex: number, dir: -1 | 1) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const qs = [...s.questions];
        const j = qIndex + dir;
        if (j < 0 || j >= qs.length) return s;
        [qs[qIndex], qs[j]] = [qs[j], qs[qIndex]];
        return { ...s, questions: qs };
      }),
    });
  };

  const updateQuestion = (sectionId: string, qid: string, patch: Partial<ExamPaperQuestion>) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id !== sectionId
          ? s
          : {
              ...s,
              questions: s.questions.map((q) => (q.id === qid ? { ...q, ...patch } : q)),
            }
      ),
    });
  };

  const addQuestion = (sectionId: string, t: ExamQuestionType) => {
    const q = newQuestion(t);
    setPaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id === sectionId ? { ...s, questions: [...s.questions, q] } : s
      ),
    });
  };

  const removeQuestion = async (sectionId: string, qid: string) => {
    const q = paper.sections.find((s) => s.id === sectionId)?.questions.find((x) => x.id === qid);
    if (q && q.prompt.trim()) {
      const ok = await confirm({
        title: "Remove this question?",
        description: "The question will be removed from the paper. You still need to save to apply this.",
        confirmLabel: "Remove question",
        destructive: true,
      });
      if (!ok) return;
    }
    setPaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id === sectionId ? { ...s, questions: s.questions.filter((q) => q.id !== qid) } : s
      ),
    });
  };

  const setOption = (sectionId: string, qid: string, optIndex: number, patch: Partial<ExamPaperOption>) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          questions: s.questions.map((q) => {
            if (q.id !== qid) return q;
            const opts = [...(q.options ?? [])];
            opts[optIndex] = { ...opts[optIndex], ...patch };
            return { ...q, options: opts };
          }),
        };
      }),
    });
  };

  const addOption = (sectionId: string, qid: string) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          questions: s.questions.map((q) => {
            if (q.id !== qid) return q;
            return {
              ...q,
              options: [...(q.options ?? []), { id: crypto.randomUUID(), label: "", correct: false }],
            };
          }),
        };
      }),
    });
  };

  const removeOption = (sectionId: string, qid: string, optIndex: number) => {
    setPaper({
      ...paper,
      sections: paper.sections.map((s) => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          questions: s.questions.map((q) => {
            if (q.id !== qid) return q;
            return { ...q, options: (q.options ?? []).filter((_, i) => i !== optIndex) };
          }),
        };
      }),
    });
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  if (!isNew && isLoading) {
    return (
      <AdminLayout>
        <AdminPageHeader title="Edit exam" description="Loading exam details…" />
        <AdminFormSkeleton fields={6} />
      </AdminLayout>
    );
  }

  if (!isNew && isError) {
    return (
      <AdminLayout>
        <AdminPageHeader title="Edit exam" />
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        <div className="text-center">
          <Button asChild variant="outline" className="press min-h-11"><Link to="/admin/exams">Back to exams</Link></Button>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <Button type="button" variant="outline" size="icon" className="press h-11 w-11 shrink-0" onClick={goBack} aria-label="Back to exams">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight md:text-3xl">{isNew ? "Create exam" : "Edit exam"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Fill in the listing details, attach PDFs, then build the paper if needed.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5" aria-labelledby="exam-details">
            <h2 id="exam-details" className="mb-4 text-base font-semibold">Listing details</h2>
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. UPSC Civil Services 2026" aria-invalid={showErrors && !title.trim()} />
                {showErrors && !title.trim() && <p role="alert" className="text-sm text-destructive">Title is required.</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} aria-invalid={showErrors && !description.trim()} />
                {showErrors && !description.trim() && <p role="alert" className="text-sm text-destructive">Description is required.</p>}
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="exam-type">Exam type</Label>
                  <Input id="exam-type" value={type} onChange={(e) => setType(e.target.value)} list="admin-exam-type-suggestions" placeholder="e.g. UPSC, Railway, Scholarship" autoComplete="off" aria-invalid={showErrors && !type.trim()} />
                  <datalist id="admin-exam-type-suggestions">
                    {EXAM_TYPE_SUGGESTIONS.map((x) => <option key={x} value={x} />)}
                  </datalist>
                  {showErrors && !type.trim() ? <p role="alert" className="text-sm text-destructive">Exam type is required.</p> : <p className="text-sm text-muted-foreground">Type your own label or pick a suggestion.</p>}
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-border p-3 sm:self-end">
                  <Checkbox id="expired" checked={expired} onCheckedChange={(v) => setExpired(v === true)} />
                  <div>
                    <Label htmlFor="expired">Mark as expired</Label>
                    <p className="text-sm text-muted-foreground">Members see an Expired tag.</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="d-notif">Notification date (optional)</Label>
                  <Input id="d-notif" type="date" value={notificationDate} onChange={(e) => setNotificationDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="d-last">Last date (optional)</Label>
                  <Input id="d-last" type="date" value={lastDate} onChange={(e) => setLastDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="d-exam">Exam date (optional)</Label>
                  <Input id="d-exam" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="eligibility">Eligibility (optional)</Label>
                <Textarea id="eligibility" value={eligibility} onChange={(e) => setEligibility(e.target.value)} rows={2} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="apply-url">Application link (optional)</Label>
                <Input id="apply-url" type="url" inputMode="url" value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://example.com/apply" aria-invalid={urlInvalid} />
                {urlInvalid ? <p role="alert" className="text-sm text-destructive">Link must start with http:// or https://</p> : <p className="text-sm text-muted-foreground">Where members can apply.</p>}
              </div>
            </div>
          </section>

          <div>
            {isNew ? (
              <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                PDF documents: save the exam first, then you can attach PDFs here.
              </p>
            ) : (
              <AdminExamDocuments examId={examId!} />
            )}
          </div>

          <Card className="rounded-2xl border-border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ListChecks className="h-4 w-4" />
                  Paper builder
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Add sections, then questions. MCQ and True/False need correct answers marked.
                </p>
              </div>
              <Button type="button" variant="outline" className="press min-h-11 shrink-0" onClick={addSection}>
                <Layers className="h-4 w-4 mr-1" />
                Section
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {paper.sections.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
                  <FileQuestion className="h-11 w-11 sm:h-9 sm:w-9 text-muted-foreground" aria-hidden />
                  <p className="text-sm text-muted-foreground">No sections yet. Add a part of the paper, for example "General Studies". This is optional.</p>
                  <Button type="button" variant="outline" className="press min-h-11" onClick={addSection}><Layers className="mr-2 h-4 w-4" aria-hidden />Add first section</Button>
                </div>
              ) : (
                paper.sections.map((section, si) => (
                  <Collapsible
                    key={section.id}
                    open={openSections[section.id] ?? true}
                    onOpenChange={(o) => setOpenSections((prev) => ({ ...prev, [section.id]: o }))}
                  >
                    <div className="rounded-xl border border-border bg-card overflow-hidden">
                      <div className="flex items-center gap-2 border-b border-border/60 bg-muted/60 px-2 py-2">
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-11 w-11 sm:h-9 sm:w-9 shrink-0" aria-label="Expand or collapse section">
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 transition-transform",
                                (openSections[section.id] ?? true) === false && "-rotate-90"
                              )}
                            />
                          </Button>
                        </CollapsibleTrigger>
                        <GripVertical className="h-4 w-4 text-muted-foreground/50 hidden sm:block" />
                        <Input
                          value={section.title}
                          onChange={(e) => updateSection(section.id, { title: e.target.value })}
                          placeholder="Section title" aria-label="Section title"
                          className="flex-1 font-medium"
                        />
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            onClick={() => moveSection(si, -1)}
 aria-label="Move section up"
                            disabled={si === 0}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 sm:h-9 sm:w-9"
                            onClick={() => moveSection(si, 1)}
 aria-label="Move section down"
                            disabled={si === paper.sections.length - 1}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 sm:h-9 sm:w-9 text-destructive"
                            onClick={() => removeSection(section.id)}
 aria-label="Remove section"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <CollapsibleContent>
                        <div className="p-4 space-y-4">
                          <div>
                            <Label className="text-xs">Section description (optional)</Label>
                            <Textarea
                              value={section.description ?? ""}
                              onChange={(e) => updateSection(section.id, { description: e.target.value })}
                              rows={2}
                              className="mt-1 text-sm"
                            />
                          </div>
                          <CustomFieldsEditor
                            label="Section metadata"
                            rows={section.customFields ?? []}
                            onChange={(rows) => updateSection(section.id, { customFields: rows })}
                          />
                          <Separator />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label className="text-sm font-medium">Questions</Label>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="outline" size="sm" className="press min-h-11">
                                  <Plus className="h-3.5 w-3.5 mr-1" />
                                  Add question
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56">
                                {EXAM_QUESTION_TYPES.map((qt) => (
                                  <DropdownMenuItem
                                    key={qt.value}
                                    onClick={() => addQuestion(section.id, qt.value)}
                                  >
                                    <span className="font-medium">{qt.label}</span>
                                    <span className="text-xs text-muted-foreground block">{qt.hint}</span>
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                          {section.questions.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No questions in this section.</p>
                          ) : (
                            <div className="space-y-3">
                              {section.questions.map((q, qi) => (
                                <div
                                  key={q.id}
                                  className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-3"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <Select
                                      value={q.type}
                                      onValueChange={(v) => {
                                        const t = v as ExamQuestionType;
                                        updateQuestion(section.id, q.id, {
                                          type: t,
                                          options: defaultOptionsForType(t),
                                        });
                                      }}
                                    >
                                      <SelectTrigger className="w-full sm:w-[220px]">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {EXAM_QUESTION_TYPES.map((qt) => (
                                          <SelectItem key={qt.value} value={qt.value}>
                                            {qt.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    <div className="flex items-center gap-0.5">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-11 w-11 sm:h-9 sm:w-9"
                                        onClick={() => moveQuestion(section.id, qi, -1)}
 aria-label="Move question up"
                                        disabled={qi === 0}
                                      >
                                        <ChevronUp className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-11 w-11 sm:h-9 sm:w-9"
                                        onClick={() => moveQuestion(section.id, qi, 1)}
 aria-label="Move question down"
                                        disabled={qi === section.questions.length - 1}
                                      >
                                        <ChevronDown className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-11 w-11 sm:h-9 sm:w-9 text-destructive"
                                        onClick={() => removeQuestion(section.id, q.id)}
 aria-label="Remove question"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                  <div>
                                    <Label className="text-xs">Question</Label>
                                    <Textarea
                                      value={q.prompt}
                                      onChange={(e) => updateQuestion(section.id, q.id, { prompt: e.target.value })}
                                      rows={2}
                                      className="mt-1 text-sm"
                                      placeholder="Enter the question text"
                                    />
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                      <Label className="text-xs">Help text</Label>
                                      <Input
                                        value={q.helpText ?? ""}
                                        onChange={(e) =>
                                          updateQuestion(section.id, q.id, { helpText: e.target.value })
                                        }
                                        className="mt-1"
                                      />
                                    </div>
                                    <div>
                                      <Label className="text-xs">Marks</Label>
                                      <Input
                                        type="number"
                                        min={0}
                                        value={q.marks ?? ""}
                                        onChange={(e) =>
                                          updateQuestion(section.id, q.id, {
                                            marks: e.target.value === "" ? undefined : Number(e.target.value),
                                          })
                                        }
                                        className="mt-1"
                                      />
                                    </div>
                                    <div className="flex items-end pb-1">
                                      <label className="flex items-center gap-2 text-xs text-foreground">
                                        <Checkbox
                                          checked={q.required !== false}
                                          onCheckedChange={(v) =>
                                            updateQuestion(section.id, q.id, { required: v === true })
                                          }
                                        />
                                        Required
                                      </label>
                                    </div>
                                  </div>
                                  {(q.type === "DESCRIPTIVE" || q.type === "SHORT_ANSWER") && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <div>
                                        <Label className="text-xs">Max length (chars)</Label>
                                        <Input
                                          type="number"
                                          min={1}
                                          value={q.maxLength ?? ""}
                                          onChange={(e) =>
                                            updateQuestion(section.id, q.id, {
                                              maxLength: e.target.value === "" ? undefined : Number(e.target.value),
                                            })
                                          }
                                          className="mt-1"
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs">Placeholder</Label>
                                        <Input
                                          value={q.placeholder ?? ""}
                                          onChange={(e) =>
                                            updateQuestion(section.id, q.id, { placeholder: e.target.value })
                                          }
                                          className="mt-1"
                                        />
                                      </div>
                                    </div>
                                  )}
                                  {(q.type === "MCQ" ||
                                    q.type === "MCQ_MULTI" ||
                                    q.type === "TRUE_FALSE") && (
                                    <div className="space-y-2">
                                      <div className="flex justify-between items-center">
                                        <Label className="text-xs">Options</Label>
                                        {q.type !== "TRUE_FALSE" && (
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="press min-h-11 text-xs"
                                            onClick={() => addOption(section.id, q.id)}
                                          >
                                            <Plus className="h-3 w-3 mr-1" />
                                            Option
                                          </Button>
                                        )}
                                      </div>
                                      {(q.options ?? []).map((opt, oi) => (
                                        <div key={opt.id || oi} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                          <Input
                                            value={opt.label}
                                            onChange={(e) =>
                                              setOption(section.id, q.id, oi, { label: e.target.value })
                                            }
                                            className="flex-1"
                                            placeholder="Option text" aria-label="Option text"
                                          />
                                          <label className="flex items-center gap-2 text-xs whitespace-nowrap shrink-0">
                                            <Checkbox
                                              checked={opt.correct === true}
                                              onCheckedChange={(v) => {
                                                const checked = v === true;
                                                if (q.type === "MCQ" && checked) {
                                                  const opts = (q.options ?? []).map((o, idx) => ({
                                                    ...o,
                                                    correct: idx === oi,
                                                  }));
                                                  updateQuestion(section.id, q.id, { options: opts });
                                                } else {
                                                  setOption(section.id, q.id, oi, { correct: checked });
                                                }
                                              }}
                                            />
                                            Correct
                                          </label>
                                          {q.type !== "TRUE_FALSE" && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="icon"
                                              className="h-11 w-11 sm:h-9 sm:w-9 text-destructive"
                                              onClick={() => removeOption(section.id, q.id, oi)}
 aria-label="Remove option"
                                              disabled={(q.options ?? []).length <= 2}
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <CustomFieldsEditor
                                    label="Question metadata"
                                    rows={q.customFields ?? []}
                                    onChange={(rows) => updateQuestion(section.id, q.id, { customFields: rows })}
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            {dirty && <p role="status" className="text-sm text-muted-foreground sm:mr-auto">You have unsaved changes.</p>}
            <Button type="button" variant="outline" className="press min-h-12 sm:min-h-10" onClick={goBack} disabled={saving}>Cancel</Button>
            <Button type="button" className="press min-h-12 sm:min-h-10" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Save className="mr-2 h-4 w-4" aria-hidden />}
              {isNew ? "Create exam" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>
      {confirmDialog}
    </AdminLayout>
  );
}
