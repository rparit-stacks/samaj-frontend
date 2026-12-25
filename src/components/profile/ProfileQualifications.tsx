import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Target, Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  examsApi,
  userApi,
  type EducationEntry,
  type EducationInput,
  type ExamInterestEntry,
  type ExamInterestInput,
} from "@/lib/api";

const LEVELS: { value: string; label: string }[] = [
  { value: "10TH", label: "10th" },
  { value: "12TH", label: "12th" },
  { value: "DIPLOMA", label: "Diploma" },
  { value: "GRADUATE", label: "Graduate" },
  { value: "POST_GRADUATE", label: "Post-graduate" },
  { value: "DOCTORATE", label: "Doctorate" },
  { value: "OTHER", label: "Other" },
];
const levelLabel = (v: string) => LEVELS.find((l) => l.value === v)?.label ?? v;
const CUSTOM_EXAM = "__custom__";
const MAX_ENTRIES = 20;

function errMsg(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}

/** Owner-only profile sections: education qualifications and competitive exams of interest. */
export function ProfileQualifications() {
  const qc = useQueryClient();
  const eduQ = useQuery({ queryKey: ["me", "education"], queryFn: userApi.getEducation });
  const examQ = useQuery({ queryKey: ["me", "examInterests"], queryFn: userApi.getExamInterests });
  const education = eduQ.data ?? [];
  const interests = examQ.data ?? [];
  const [pendingDelete, setPendingDelete] = useState<{ kind: "edu" | "exam"; id: string } | null>(null);

  const [eduOpen, setEduOpen] = useState(false);
  const [eduEditing, setEduEditing] = useState<EducationEntry | null>(null);
  const [examOpen, setExamOpen] = useState(false);
  const [examEditing, setExamEditing] = useState<ExamInterestEntry | null>(null);

  const delEdu = useMutation({
    mutationFn: (id: string) => userApi.deleteEducation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me", "education"] }),
    onError: (e) => toast.error(errMsg(e, "Could not delete")),
  });
  const delExam = useMutation({
    mutationFn: (id: string) => userApi.deleteExamInterest(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me", "examInterests"] }),
    onError: (e) => toast.error(errMsg(e, "Could not delete")),
  });

  return (
    <div className="space-y-4">
      <section className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10"><GraduationCap className="h-5 w-5 text-primary" /></span>
            <h2 className="text-base font-semibold">Education</h2>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="press h-11 shrink-0 gap-1 rounded-xl"
            disabled={education.length >= MAX_ENTRIES}
            onClick={() => {
              setEduEditing(null);
              setEduOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        {eduQ.isLoading ? (
          <Skeleton className="h-16 rounded-xl" />
        ) : eduQ.isError ? (
          <ErrorState compact error={eduQ.error} onRetry={() => void eduQ.refetch()} retrying={eduQ.isRefetching} />
        ) : education.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add your educational qualifications. You can add more than one.</p>
        ) : (
          <ul className="space-y-2">
            {education.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 rounded-xl bg-muted/50 p-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium break-words">
                    {e.degree}
                    {e.fieldOfStudy ? ` (${e.fieldOfStudy})` : ""}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {levelLabel(e.level)}
                    {e.institution ? ` • ${e.institution}` : ""}
                    {e.yearOfPassing ? ` • ${e.yearOfPassing}` : ""}
                    {e.grade ? ` • ${e.grade}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0">
                  <Button
                    size="icon" className="press h-11 w-11"
                    variant="ghost"
                    aria-label="Edit qualification"
                    onClick={() => {
                      setEduEditing(e);
                      setEduOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon" className="press h-11 w-11"
                    variant="ghost"
                    aria-label="Delete qualification"
                    disabled={delEdu.isPending}
                    onClick={() => setPendingDelete({ kind: "edu", id: e.id })}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3" style={{ "--i": 1 } as React.CSSProperties}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/20"><Target className="h-5 w-5 text-secondary-foreground" /></span>
            <h2 className="text-base font-semibold leading-snug">Competitive exams I am preparing for</h2>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="press h-11 shrink-0 gap-1 rounded-xl"
            disabled={interests.length >= MAX_ENTRIES}
            onClick={() => {
              setExamEditing(null);
              setExamOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        {examQ.isLoading ? (
          <Skeleton className="h-16 rounded-xl" />
        ) : examQ.isError ? (
          <ErrorState compact error={examQ.error} onRetry={() => void examQ.refetch()} retrying={examQ.isRefetching} />
        ) : interests.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tell us which exams you are preparing for or interested in.</p>
        ) : (
          <ul className="space-y-2">
            {interests.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 p-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium break-words">{x.examName}</p>
                  <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant={x.status === "PREPARING" ? "default" : "secondary"}>
                      {x.status === "PREPARING" ? "Preparing" : "Interested"}
                    </Badge>
                    {x.targetYear ? <span>Target {x.targetYear}</span> : null}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <Button
                    size="icon" className="press h-11 w-11"
                    variant="ghost"
                    aria-label="Edit exam"
                    onClick={() => {
                      setExamEditing(x);
                      setExamOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon" className="press h-11 w-11"
                    variant="ghost"
                    aria-label="Remove exam"
                    disabled={delExam.isPending}
                    onClick={() => setPendingDelete({ kind: "exam", id: x.id })}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingDelete?.kind === "edu" ? "Delete this qualification?" : "Remove this exam?"}</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (pendingDelete?.kind === "edu") delEdu.mutate(pendingDelete.id);
                else if (pendingDelete) delExam.mutate(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <EducationDialog
        open={eduOpen}
        onOpenChange={setEduOpen}
        entry={eduEditing}
        onSaved={() => qc.invalidateQueries({ queryKey: ["me", "education"] })}
      />
      <ExamInterestDialog
        open={examOpen}
        onOpenChange={setExamOpen}
        entry={examEditing}
        onSaved={() => qc.invalidateQueries({ queryKey: ["me", "examInterests"] })}
      />
    </div>
  );
}

function EducationDialog({
  open,
  onOpenChange,
  entry,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: EducationEntry | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && <EducationForm key={entry?.id ?? "new"} entry={entry} onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function EducationForm({ entry, onClose, onSaved }: { entry: EducationEntry | null; onClose: () => void; onSaved: () => void }) {
  const [level, setLevel] = useState(entry?.level ?? "GRADUATE");
  const [degree, setDegree] = useState(entry?.degree ?? "");
  const [field, setField] = useState(entry?.fieldOfStudy ?? "");
  const [institution, setInstitution] = useState(entry?.institution ?? "");
  const [year, setYear] = useState(entry?.yearOfPassing ? String(entry.yearOfPassing) : "");
  const [grade, setGrade] = useState(entry?.grade ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!degree.trim()) {
      toast.error("Degree / course is required");
      return;
    }
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 1950 || y > 2100)) {
      toast.error("Enter a valid year");
      return;
    }
    const body: EducationInput = {
      level,
      degree: degree.trim(),
      fieldOfStudy: field.trim() || null,
      institution: institution.trim() || null,
      yearOfPassing: y,
      grade: grade.trim() || null,
    };
    setSaving(true);
    try {
      if (entry) await userApi.updateEducation(entry.id, body);
      else await userApi.addEducation(body);
      onSaved();
      toast.success(entry ? "Qualification updated" : "Qualification added");
      onClose();
    } catch (e) {
      toast.error(errMsg(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry ? "Edit qualification" : "Add qualification"}</DialogTitle>
        <DialogDescription>Only you can see your education details.</DialogDescription>
      </DialogHeader>
      <div className="space-y-5">
        <div className="space-y-2">
          <Label>Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVELS.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="edu-degree">Degree / course</Label>
          <Input id="edu-degree" value={degree} onChange={(e) => setDegree(e.target.value)} placeholder="e.g. B.Tech" maxLength={255} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edu-field">Field / stream (optional)</Label>
          <Input id="edu-field" value={field} onChange={(e) => setField(e.target.value)} placeholder="e.g. Computer Science" maxLength={255} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edu-inst">Institution (optional)</Label>
          <Input id="edu-inst" value={institution} onChange={(e) => setInstitution(e.target.value)} maxLength={255} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="edu-year">Year of passing</Label>
            <Input id="edu-year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2024" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edu-grade">Grade / % (optional)</Label>
            <Input id="edu-grade" value={grade} onChange={(e) => setGrade(e.target.value)} maxLength={64} />
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={() => void save()} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}

function ExamInterestDialog({
  open,
  onOpenChange,
  entry,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: ExamInterestEntry | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && <ExamInterestForm key={entry?.id ?? "new"} entry={entry} onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function ExamInterestForm({ entry, onClose, onSaved }: { entry: ExamInterestEntry | null; onClose: () => void; onSaved: () => void }) {
  const { data: exams, isLoading: examsLoading, isError: examsError } = useQuery({
    queryKey: ["exams", "picker"],
    queryFn: () => examsApi.list({ page: 0, size: 100 }),
    staleTime: 5 * 60_000,
  });
  const catalogue = exams?.content ?? [];
  const [pick, setPick] = useState<string>(entry ? (entry.examId ?? CUSTOM_EXAM) : "");
  const [name, setName] = useState(entry?.examName ?? "");
  const [year, setYear] = useState(entry?.targetYear ? String(entry.targetYear) : "");
  const [status, setStatus] = useState<"PREPARING" | "INTERESTED">(entry?.status ?? "INTERESTED");
  const [saving, setSaving] = useState(false);
  const [triedSave, setTriedSave] = useState(false);

  // The name box is only needed when the exam is not in the list.
  const showNameField = !examsLoading && (pick === CUSTOM_EXAM || catalogue.length === 0);
  const missingExam = triedSave && !name.trim();

  const onPick = (v: string) => {
    setPick(v);
    if (v === CUSTOM_EXAM) {
      setName("");
    } else {
      const ex = catalogue.find((c) => c.id === v);
      if (ex) setName(ex.title);
    }
  };

  const save = async () => {
    setTriedSave(true);
    if (!name.trim()) {
      toast.error("Choose an exam or type its name");
      return;
    }
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 2000 || y > 2100)) {
      toast.error("Enter a valid target year");
      return;
    }
    const body: ExamInterestInput = {
      examId: pick && pick !== CUSTOM_EXAM ? pick : null,
      examName: name.trim(),
      targetYear: y,
      status,
    };
    setSaving(true);
    try {
      if (entry) await userApi.updateExamInterest(entry.id, body);
      else await userApi.addExamInterest(body);
      onSaved();
      toast.success(entry ? "Exam updated" : "Exam added");
      onClose();
    } catch (e) {
      toast.error(errMsg(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  const goals = [
    { value: "INTERESTED" as const, label: "Interested", hint: "Keeping an eye on it" },
    { value: "PREPARING" as const, label: "Preparing", hint: "Actively studying" },
  ];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry ? "Edit exam" : "Add exam"}</DialogTitle>
        <DialogDescription>Tell us which exam you are preparing for or interested in.</DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="exam-pick">Exam</Label>
          {examsLoading ? (
            <Skeleton className="h-12 w-full rounded-xl md:h-10" />
          ) : catalogue.length > 0 ? (
            <Select value={pick} onValueChange={onPick}>
              <SelectTrigger id="exam-pick" aria-invalid={missingExam && !pick}>
                <SelectValue placeholder="Choose from the list" />
              </SelectTrigger>
              <SelectContent>
                {catalogue.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
                <SelectItem value={CUSTOM_EXAM}>Other exam (type the name)</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-muted-foreground">
              {examsError
                ? "We couldn't load the exam list. You can still type the exam name below."
                : "No exams are listed yet. Type the exam name below."}
            </p>
          )}
          {missingExam && !showNameField && (
            <p role="alert" className="text-sm text-destructive">
              Please choose an exam.
            </p>
          )}
        </div>

        {showNameField && (
          <div className="space-y-2 rise-in">
            <Label htmlFor="exam-name">Exam name</Label>
            <Input
              id="exam-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={255}
              autoComplete="off"
              placeholder="e.g. UPSC Civil Services"
              aria-invalid={missingExam}
            />
            {missingExam && (
              <p role="alert" className="text-sm text-destructive">
                Please type the exam name.
              </p>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label id="exam-goal-label">Your goal</Label>
          <div role="radiogroup" aria-labelledby="exam-goal-label" className="grid grid-cols-2 gap-3">
            {goals.map((g) => {
              const selected = status === g.value;
              return (
                <button
                  key={g.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setStatus(g.value)}
                  className={cn(
                    "press-sm min-h-14 select-none rounded-xl border-[1.5px] px-3.5 py-2.5 text-left transition-colors",
                    selected ? "border-primary bg-primary/10" : "border-input bg-card",
                  )}
                >
                  <span className={cn("block text-sm font-semibold", selected ? "text-primary" : "text-foreground")}>{g.label}</span>
                  <span className="block text-xs text-muted-foreground">{g.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="exam-year">
            Target year <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="exam-year"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="e.g. 2027"
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={() => void save()} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
