import { AlertTriangle, Pencil } from "lucide-react";
import type { WizardForm } from "./form-state";
import { ageFromDob } from "./form-state";

const HABIT: Record<string, string> = {
  NO: "No",
  OCCASIONALLY: "Occasionally",
  YES: "Yes",
  PREFER_NOT_TO_SAY: "Prefer not to say",
};
const GENDER: Record<string, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };

type Row = [string, string | undefined];

function range(a: string, b: string, unit: string): string | undefined {
  if (a && b) return `${a} to ${b}${unit}`;
  if (a) return `From ${a}${unit}`;
  if (b) return `Up to ${b}${unit}`;
  return undefined;
}

function Block({ title, step, rows, onEdit, children }: { title: string; step: number; rows?: Row[]; onEdit: (s: number) => void; children?: React.ReactNode }) {
  const shown = (rows ?? []).filter(([, v]) => v && v.trim());
  return (
    <section className="rise-in rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6" aria-label={title}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold">{title}</h3>
        <button
          type="button"
          onClick={() => onEdit(step)}
          aria-label={`Edit ${title}`}
          className="press inline-flex h-11 select-none items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil className="h-4 w-4" aria-hidden /> Edit
        </button>
      </div>
      {children}
      {shown.length > 0 ? (
        <dl className="divide-y divide-border/60">
          {shown.map(([k, v]) => (
            <div key={k} className="flex gap-4 py-2.5 text-sm">
              <dt className="w-2/5 shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 flex-1 whitespace-pre-line break-words font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        !children && <p className="text-sm text-muted-foreground">Nothing added yet.</p>
      )}
    </section>
  );
}

export function ProfileReview({ form: f, onEdit }: { form: WizardForm; onEdit: (step: number) => void }) {
  const age = ageFromDob(f.dateOfBirth);
  const place = [f.city, f.stateName, f.country].map((x) => x.trim()).filter(Boolean).join(", ");
  const main = Math.min(Math.max(0, f.primaryPhotoIndex), Math.max(0, f.photoUrls.length - 1));
  return (
    <div className="space-y-5">
      <Block
        title="Basics"
        step={1}
        onEdit={onEdit}
        rows={[
          ["Profile for", f.profileSubject === "SELF" ? "Myself" : "Someone else"],
          ["Relation", f.profileSubject === "RELATIVE" ? f.relativeRelation : undefined],
          ["Name", f.displayName],
          ["Gender", GENDER[f.gender]],
          ["Date of birth", f.dateOfBirth ? `${f.dateOfBirth}${age != null && age >= 0 ? ` (age ${age})` : ""}` : undefined],
          ["Marital status", f.maritalStatus],
          ["Height", f.heightCm ? `${f.heightCm} cm` : undefined],
          ["Weight", f.weightKg ? `${f.weightKg} kg` : undefined],
          ["Lives in", place],
        ]}
      />
      <Block
        title="Education & background"
        step={2}
        onEdit={onEdit}
        rows={[
          ["Education", f.education],
          ["College", f.college],
          ["Profession", f.profession],
          ["Company", f.company],
          ["Income", f.incomeBracket],
          ["Religion", f.religion],
          ["Caste", f.caste],
          ["Mother tongue", f.motherTongue],
          ["Native place", f.nativePlace],
        ]}
      />
      <Block
        title="Family"
        step={3}
        onEdit={onEdit}
        rows={[
          ["Father", f.familyFather],
          ["Mother", f.familyMother],
          ["Siblings", f.familySiblings],
          ["Family type", f.familyType],
          ["Family values", f.familyValues],
        ]}
      />
      <Block
        title="Lifestyle & about"
        step={4}
        onEdit={onEdit}
        rows={[
          ["Smoking", HABIT[f.smoking]],
          ["Drinking", HABIT[f.drinking]],
          ["Hobbies", f.hobbies],
          ["About me", f.bio],
        ]}
      />
      <Block
        title="Partner preferences"
        step={5}
        onEdit={onEdit}
        rows={[
          ["Age", range(f.partnerAgeMin, f.partnerAgeMax, " years")],
          ["Height", range(f.partnerHeightMinCm, f.partnerHeightMaxCm, " cm")],
          ["Location", f.partnerLocationNote],
          ["Education", f.partnerEducationNote],
          ["Profession", f.partnerProfessionNote],
          ["Other expectations", f.partnerOtherExpectations],
        ]}
      />
      <Block title="Photos" step={6} onEdit={onEdit}>
        {f.photoUrls.length === 0 ? (
          <p className="flex items-start gap-2 rounded-xl bg-warning/10 p-3 text-sm text-foreground" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            Add at least one photo to publish your profile.
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {f.photoUrls.map((u, i) => (
              <div key={u} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
                <img src={u} alt={`Photo ${i + 1}${i === main ? " (main)" : ""}`} className="h-full w-full object-cover" />
                {i === main && <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">Main</span>}
              </div>
            ))}
          </div>
        )}
      </Block>
    </div>
  );
}
