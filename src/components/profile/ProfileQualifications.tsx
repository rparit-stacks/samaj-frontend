import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Target, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  const { data: education = [] } = useQuery({ queryKey: ["me", "education"], queryFn: userApi.getEducation });
  const { data: interests = [] } = useQuery({ queryKey: ["me", "examInterests"], queryFn: userApi.getExamInterests });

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
    <div className="px-4 py-3 space-y-4">
      <section className="rounded-2xl border border-border/70 bg-card p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" />
            <p className="font-semibold text-sm">Education</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 rounded-xl"
            disabled={education.length >= MAX_ENTRIES}
            onClick={() => {
              setEduEditing(null);
              setEduOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        {education.length === 0 ? (
          <p className="text-xs text-muted-foreground">Add your educational qualifications. You can add more than one.</p>
        ) : (
          <ul className="space-y-2">
            {education.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 rounded-xl bg-muted/40 p-2.5">
                <div className="min-w-0 text-sm">
                  <p className="font-medium truncate">
                    {e.degree}
                    {e.fieldOfStudy ? ` (${e.fieldOfStudy})` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {levelLabel(e.level)}
                    {e.institution ? ` • ${e.institution}` : ""}
                    {e.yearOfPassing ? ` • ${e.yearOfPassing}` : ""}
                    {e.grade ? ` • ${e.grade}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0">
                  <Button
                    size="icon-sm"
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
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Delete qualification"
                    disabled={delEdu.isPending}
                    onClick={() => {
                      if (window.confirm("Delete this qualification?")) delEdu.mutate(e.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <p className="font-semibold text-sm">Competitive exams I want to prepare for</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 rounded-xl"
            disabled={interests.length >= MAX_ENTRIES}
            onClick={() => {
              setExamEditing(null);
              setExamOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        {interests.length === 0 ? (
          <p className="text-xs text-muted-foreground">Tell us which exams you are preparing for or interested in.</p>
        ) : (
          <ul className="space-y-2">
            {interests.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 p-2.5">
                <div className="min-w-0 text-sm">
                  <p className="font-medium truncate">{x.examName}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant={x.status === "PREPARING" ? "default" : "secondary"}>
                      {x.status === "PREPARING" ? "Preparing" : "Interested"}
                    </Badge>
                    {x.targetYear ? <span>Target {x.targetYear}</span> : null}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <Button
                    size="icon-sm"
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
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Remove exam"
                    disabled={delExam.isPending}
                    onClick={() => delExam.mutate(x.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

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
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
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
      <div className="space-y-3">
        <div className="space-y-1.5">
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
        <div className="space-y-1.5">
          <Label htmlFor="edu-degree">Degree / course</Label>
          <Input id="edu-degree" value={degree} onChange={(e) => setDegree(e.target.value)} placeholder="e.g. B.Tech" maxLength={255} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edu-field">Field / stream (optional)</Label>
          <Input id="edu-field" value={field} onChange={(e) => setField(e.target.value)} placeholder="e.g. Computer Science" maxLength={255} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edu-inst">Institution (optional)</Label>
          <Input id="edu-inst" value={institution} onChange={(e) => setInstitution(e.target.value)} maxLength={255} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="edu-year">Year of passing</Label>
            <Input id="edu-year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2024" />
          </div>
          <div className="space-y-1.5">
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
          {saving ? "Saving..." : "Save"}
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
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        {open && <ExamInterestForm key={entry?.id ?? "new"} entry={entry} onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function ExamInterestForm({ entry, onClose, onSaved }: { entry: ExamInterestEntry | null; onClose: () => void; onSaved: () => void }) {
  const { data: exams } = useQuery({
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

  const onPick = (v: string) => {
    setPick(v);
    if (v !== CUSTOM_EXAM) {
      const ex = catalogue.find((c) => c.id === v);
      if (ex) setName(ex.title);
    }
  };

  const save = async () => {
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

  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry ? "Edit exam" : "Add exam"}</DialogTitle>
        <DialogDescription>Pick an exam from the list or type any other exam.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>Exam from catalogue</Label>
          <Select value={pick} onValueChange={onPick}>
            <SelectTrigger>
              <SelectValue placeholder="Select an exam" />
            </SelectTrigger>
            <SelectContent>
              {catalogue.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.title}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM_EXAM}>Other (type below)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-name">Exam name</Label>
          <Input
            id="exam-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (pick && pick !== CUSTOM_EXAM) setPick(CUSTOM_EXAM);
            }}
            maxLength={255}
            placeholder="e.g. UPSC CSE"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as "PREPARING" | "INTERESTED")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PREPARING">Preparing</SelectItem>
                <SelectItem value="INTERESTED">Interested</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exam-year">Target year (optional)</Label>
            <Input id="exam-year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2027" />
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
