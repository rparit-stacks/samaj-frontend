import type {
  MatrimonyDrinkingHabit,
  MatrimonyGender,
  MatrimonyProfileDetail,
  MatrimonyProfileSubject,
  MatrimonySmokingHabit,
} from "@/lib/api";

/** Steps 1-6 are saved to the server (draftStep); step 7 (review) is only on this screen. */
export const SAVED_STEPS = 6;
export const REVIEW_STEP = 7;

export const WIZARD_STEPS = [
  { id: 1, title: "Basics" },
  { id: 2, title: "Education & background" },
  { id: 3, title: "Family" },
  { id: 4, title: "Lifestyle & about" },
  { id: 5, title: "Partner preferences" },
  { id: 6, title: "Photos" },
  { id: 7, title: "Review & publish" },
];

export interface WizardForm {
  profileSubject: MatrimonyProfileSubject;
  relativeRelation: string;
  displayName: string;
  gender: MatrimonyGender;
  dateOfBirth: string;
  maritalStatus: string;
  heightCm: string;
  weightKg: string;
  city: string;
  stateName: string;
  country: string;
  education: string;
  college: string;
  profession: string;
  company: string;
  incomeBracket: string;
  religion: string;
  caste: string;
  motherTongue: string;
  nativePlace: string;
  familyFather: string;
  familyMother: string;
  familySiblings: string;
  familyType: string;
  familyValues: string;
  smoking: MatrimonySmokingHabit;
  drinking: MatrimonyDrinkingHabit;
  hobbies: string;
  bio: string;
  partnerAgeMin: string;
  partnerAgeMax: string;
  partnerHeightMinCm: string;
  partnerHeightMaxCm: string;
  partnerEducationNote: string;
  partnerProfessionNote: string;
  partnerLocationNote: string;
  partnerOtherExpectations: string;
  photoUrls: string[];
  primaryPhotoIndex: number;
}

export const EMPTY_FORM: WizardForm = {
  profileSubject: "SELF",
  relativeRelation: "",
  displayName: "",
  gender: "MALE",
  dateOfBirth: "",
  maritalStatus: "",
  heightCm: "",
  weightKg: "",
  city: "",
  stateName: "",
  country: "",
  education: "",
  college: "",
  profession: "",
  company: "",
  incomeBracket: "",
  religion: "",
  caste: "",
  motherTongue: "",
  nativePlace: "",
  familyFather: "",
  familyMother: "",
  familySiblings: "",
  familyType: "",
  familyValues: "",
  smoking: "PREFER_NOT_TO_SAY",
  drinking: "PREFER_NOT_TO_SAY",
  hobbies: "",
  bio: "",
  partnerAgeMin: "",
  partnerAgeMax: "",
  partnerHeightMinCm: "",
  partnerHeightMaxCm: "",
  partnerEducationNote: "",
  partnerProfessionNote: "",
  partnerLocationNote: "",
  partnerOtherExpectations: "",
  photoUrls: [],
  primaryPhotoIndex: 0,
};

const num = (n: number | null | undefined) => (n != null ? String(n) : "");

export function formFromDetail(d: MatrimonyProfileDetail): WizardForm {
  return {
    profileSubject: d.profileSubject,
    relativeRelation: d.relativeRelation ?? "",
    displayName: d.displayName,
    gender: d.gender,
    dateOfBirth: d.dateOfBirth?.slice(0, 10) ?? "",
    maritalStatus: d.maritalStatus ?? "",
    heightCm: num(d.heightCm),
    weightKg: num(d.weightKg),
    city: d.city ?? "",
    stateName: d.state ?? "",
    country: d.country ?? "",
    education: d.education ?? "",
    college: d.college ?? "",
    profession: d.profession ?? "",
    company: d.company ?? "",
    incomeBracket: d.incomeBracket ?? "",
    religion: d.religion ?? "",
    caste: d.caste ?? "",
    motherTongue: d.motherTongue ?? "",
    nativePlace: d.nativePlace ?? "",
    familyFather: d.family.father ?? "",
    familyMother: d.family.mother ?? "",
    familySiblings: d.family.siblings ?? "",
    familyType: d.family.familyType ?? "",
    familyValues: d.family.familyValues ?? "",
    smoking: (d.smoking ?? "PREFER_NOT_TO_SAY") as MatrimonySmokingHabit,
    drinking: (d.drinking ?? "PREFER_NOT_TO_SAY") as MatrimonyDrinkingHabit,
    hobbies: (d.hobbies ?? []).join(", "),
    bio: d.bio ?? "",
    partnerAgeMin: num(d.partnerPreferences.ageMin),
    partnerAgeMax: num(d.partnerPreferences.ageMax),
    partnerHeightMinCm: num(d.partnerPreferences.heightMinCm),
    partnerHeightMaxCm: num(d.partnerPreferences.heightMaxCm),
    partnerEducationNote: d.partnerPreferences.educationNote ?? "",
    partnerProfessionNote: d.partnerPreferences.professionNote ?? "",
    partnerLocationNote: d.partnerPreferences.locationNote ?? "",
    partnerOtherExpectations: d.partnerOtherExpectations ?? "",
    photoUrls: [...(d.photoUrls ?? [])],
    primaryPhotoIndex: d.privacy?.primaryPhotoIndex ?? 0,
  };
}

const toInt = (s: string) => (s ? parseInt(s, 10) : null);

/** Same payload contract as before: fields are included up to and including step `s`. */
export function buildPayloadForStep(f: WizardForm, s: number, draftStep: number): Record<string, unknown> {
  const base: Record<string, unknown> = { draftStep };
  if (s >= 1) {
    base.displayName = f.displayName.trim();
    base.gender = f.gender;
    base.dateOfBirth = f.dateOfBirth;
    base.profileSubject = f.profileSubject;
    base.relativeRelation = f.profileSubject === "RELATIVE" ? f.relativeRelation.trim() || null : null;
    base.maritalStatus = f.maritalStatus.trim() || null;
    base.heightCm = toInt(f.heightCm);
    base.weightKg = toInt(f.weightKg);
    base.city = f.city.trim() || null;
    base.state = f.stateName.trim() || null;
    base.country = f.country.trim() || null;
  }
  if (s >= 2) {
    base.education = f.education.trim() || null;
    base.college = f.college.trim() || null;
    base.profession = f.profession.trim() || null;
    base.company = f.company.trim() || null;
    base.incomeBracket = f.incomeBracket.trim() || null;
    base.religion = f.religion.trim() || null;
    base.caste = f.caste.trim() || null;
    base.motherTongue = f.motherTongue.trim() || null;
    base.nativePlace = f.nativePlace.trim() || null;
  }
  if (s >= 3) {
    base.familyFather = f.familyFather.trim() || null;
    base.familyMother = f.familyMother.trim() || null;
    base.familySiblings = f.familySiblings.trim() || null;
    base.familyType = f.familyType.trim() || null;
    base.familyValues = f.familyValues.trim() || null;
  }
  if (s >= 4) {
    base.smoking = f.smoking;
    base.drinking = f.drinking;
    base.hobbies = f.hobbies
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    base.bio = f.bio.trim() || null;
  }
  if (s >= 5) {
    base.partnerAgeMin = toInt(f.partnerAgeMin);
    base.partnerAgeMax = toInt(f.partnerAgeMax);
    base.partnerHeightMinCm = toInt(f.partnerHeightMinCm);
    base.partnerHeightMaxCm = toInt(f.partnerHeightMaxCm);
    base.partnerEducationNote = f.partnerEducationNote.trim() || null;
    base.partnerProfessionNote = f.partnerProfessionNote.trim() || null;
    base.partnerLocationNote = f.partnerLocationNote.trim() || null;
    base.partnerOtherExpectations = f.partnerOtherExpectations.trim() || null;
  }
  if (s >= 6) {
    base.photoUrls = f.photoUrls;
    base.primaryPhotoIndex =
      f.photoUrls.length === 0 ? 0 : Math.min(Math.max(0, f.primaryPhotoIndex), f.photoUrls.length - 1);
  }
  return base;
}

export function ageFromDob(dob: string): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
  return a;
}

/** Returns field-key to message. Keys match the element ids ("mx-" + key). */
export function validateStep(step: number, f: WizardForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 1) {
    if (!f.displayName.trim()) e.displayName = "Enter the name for this profile.";
    if (!f.dateOfBirth) e.dateOfBirth = "Choose the date of birth.";
    else {
      const age = ageFromDob(f.dateOfBirth);
      if (age == null) e.dateOfBirth = "Enter a valid date of birth.";
      else if (age < 0) e.dateOfBirth = "The date of birth cannot be in the future.";
    }
  }
  if (step === 5) {
    const a1 = toInt(f.partnerAgeMin);
    const a2 = toInt(f.partnerAgeMax);
    if (a1 != null && a2 != null && a1 > a2) e.partnerAgeMax = "Maximum age must be at least the minimum age.";
    const h1 = toInt(f.partnerHeightMinCm);
    const h2 = toInt(f.partnerHeightMaxCm);
    if (h1 != null && h2 != null && h1 > h2) e.partnerHeightMaxCm = "Maximum height must be at least the minimum height.";
  }
  return e;
}

// Local autosave of the in-progress form (this device only).
export interface LocalDraft {
  form: WizardForm;
  step: number;
  savedAt: number;
}

const keyFor = (id: string | null | undefined) => `matrimony-wizard-draft:${id ?? "new"}`;

export function readLocalDraft(id: string | null | undefined): LocalDraft | null {
  try {
    const raw = localStorage.getItem(keyFor(id));
    if (!raw) return null;
    const p = JSON.parse(raw) as LocalDraft;
    if (!p || typeof p !== "object" || !p.form) return null;
    return { form: { ...EMPTY_FORM, ...p.form }, step: p.step || 1, savedAt: p.savedAt || Date.now() };
  } catch {
    return null;
  }
}

export function writeLocalDraft(id: string | null | undefined, draft: LocalDraft) {
  try {
    localStorage.setItem(keyFor(id), JSON.stringify(draft));
  } catch (err) {
    console.warn("Could not autosave the matrimony draft on this device", err);
  }
}

export function clearLocalDraft(id: string | null | undefined) {
  try {
    localStorage.removeItem(keyFor(id));
  } catch (err) {
    console.warn("Could not clear the matrimony draft on this device", err);
  }
}

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  PAUSED: "Hidden",
  ARCHIVED: "Archived",
};
