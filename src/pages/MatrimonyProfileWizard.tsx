import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpenText,
  CheckCircle2,
  ChevronLeft,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  ImageIcon,
  Leaf,
  Loader2,
  MapPin,
  RotateCcw,
  Ruler,
  Sparkles,
  User,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { matrimonyApi, type MatrimonyGender, type MatrimonyProfileSubject } from "@/lib/api";
import { friendlyError, friendlyErrorText } from "@/lib/errors";
import {
  ChoiceCards,
  ChoiceChips,
  FieldHelp,
  FormSection,
  StickyBar,
  WizardProgress,
  WizardSkeleton,
} from "@/components/matrimony/form-parts";
import { AreaField, TextField } from "@/components/matrimony/form-fields";
import { MatrimonyPhotoManager } from "@/components/matrimony/form-photos";
import { ProfileReview } from "@/components/matrimony/form-review";
import {
  EMPTY_FORM,
  REVIEW_STEP,
  SAVED_STEPS,
  WIZARD_STEPS,
  ageFromDob,
  buildPayloadForStep,
  clearLocalDraft,
  formFromDetail,
  readLocalDraft,
  validateStep,
  writeLocalDraft,
  type LocalDraft,
  type WizardForm,
} from "@/components/matrimony/form-state";

const MARITAL = ["Single", "Divorced", "Widowed"].map((v) => ({ value: v, label: v }));
const FAMILY_TYPES = ["Nuclear", "Joint"].map((v) => ({ value: v, label: v }));
const GENDERS: { value: MatrimonyGender; label: string }[] = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];
const HABITS = [
  { value: "NO", label: "No" },
  { value: "OCCASIONALLY", label: "Occasionally" },
  { value: "YES", label: "Yes" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

function timeAgo(ts: number): string {
  const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export default function MatrimonyProfileWizard() {
  const { profileId } = useParams<{ profileId?: string }>();
  const isNew = !profileId;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const keyboardInset = useKeyboardInset();

  const [form, setForm] = useState<WizardForm>(EMPTY_FORM);
  const [step, setStep] = useState(1);
  const [maxReached, setMaxReached] = useState(1);
  const [draftFloor, setDraftFloor] = useState(1);
  const [localId, setLocalId] = useState<string | null>(profileId ?? null);
  const [saving, setSaving] = useState(false);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [attempted, setAttempted] = useState<Set<number>>(new Set());
  const [savedSnap, setSavedSnap] = useState(() => JSON.stringify(EMPTY_FORM));
  const [inited, setInited] = useState(isNew);
  const [draftOffer, setDraftOffer] = useState<LocalDraft | null>(() => {
    if (!isNew) return null;
    const d = readLocalDraft(null);
    return d && JSON.stringify(d.form) !== JSON.stringify(EMPTY_FORM) ? d : null;
  });
  const [returnToReview, setReturnToReview] = useState(false);
  const [published, setPublished] = useState<string | null>(null);

  const effectiveId = localId ?? profileId;

  const profileQ = useQuery({
    queryKey: ["matrimony-profile", effectiveId],
    queryFn: () => matrimonyApi.getProfile(effectiveId!),
    enabled: !!effectiveId && !isNew,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const existing = profileQ.data;

  // Load the saved profile into the form once (a later refetch must not overwrite what the user is typing).
  useEffect(() => {
    if (!existing || inited) return;
    const f = formFromDetail(existing);
    const snap = JSON.stringify(f);
    setForm(f);
    setSavedSnap(snap);
    const ds = Math.min(SAVED_STEPS, Math.max(1, existing.draftStep || 1));
    setDraftFloor(ds);
    const start = existing.status === "DRAFT" ? ds : 1;
    setStep(start);
    setMaxReached(existing.status === "DRAFT" ? ds : REVIEW_STEP);
    const d = readLocalDraft(existing.id);
    if (d && JSON.stringify(d.form) !== snap) setDraftOffer(d);
    setInited(true);
  }, [existing, inited]);

  const snapshot = useMemo(() => JSON.stringify(form), [form]);
  const dirty = inited && snapshot !== savedSnap && !published;

  // Autosave the in-progress form on this device (per profile), cleared once it matches the server.
  useEffect(() => {
    if (!inited || draftOffer || published) return;
    const key = isNew ? null : effectiveId;
    if (!dirty) {
      clearLocalDraft(key);
      return;
    }
    const t = window.setTimeout(() => writeLocalDraft(key, { form, step: Math.min(step, SAVED_STEPS), savedAt: Date.now() }), 400);
    return () => window.clearTimeout(t);
  }, [form, step, dirty, inited, draftOffer, published, isNew, effectiveId]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const set = useCallback(<K extends keyof WizardForm>(k: K, v: WizardForm[K]) => setForm((p) => ({ ...p, [k]: v })), []);

  const errors = attempted.has(step) ? validateStep(step, form) : {};
  const age = ageFromDob(form.dateOfBirth);

  const scrollTop = () => {
    document.getElementById("mx-wizard-top")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const goTo = (n: number) => {
    setStep(n);
    window.setTimeout(scrollTop, 0);
  };

  const focusFirstError = (errs: Record<string, string>) => {
    const key = Object.keys(errs)[0];
    if (!key) return;
    window.setTimeout(() => {
      const el = document.getElementById(`mx-${key}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    }, 50);
  };

  const persist = async (s: number): Promise<boolean> => {
    const snapAtSave = JSON.stringify(form);
    setSaving(true);
    try {
      if (isNew && !effectiveId) {
        const created = await matrimonyApi.createProfile({
          displayName: form.displayName.trim(),
          gender: form.gender,
          dateOfBirth: form.dateOfBirth,
          profileSubject: form.profileSubject,
          relativeRelation: form.profileSubject === "RELATIVE" ? form.relativeRelation.trim() || undefined : undefined,
          heightCm: form.heightCm ? parseInt(form.heightCm, 10) : undefined,
          city: form.city.trim() || undefined,
          state: form.stateName.trim() || undefined,
          country: form.country.trim() || undefined,
        });
        setLocalId(created.id);
        await matrimonyApi.updateProfile(created.id, buildPayloadForStep(form, 1, 2));
        clearLocalDraft(null);
        void qc.invalidateQueries({ queryKey: ["matrimony-me"] });
        toast({ title: "Draft saved", description: "Continue with the next steps." });
        navigate(`/matrimony/profile/${created.id}/edit`, { replace: true });
        return true;
      }
      const floor = Math.min(SAVED_STEPS, Math.max(s, draftFloor));
      await matrimonyApi.updateProfile(effectiveId!, buildPayloadForStep(form, s, floor));
      setDraftFloor(floor);
      setSavedSnap(snapAtSave);
      void qc.invalidateQueries({ queryKey: ["matrimony-me"] });
      void qc.invalidateQueries({ queryKey: ["matrimony-profile", effectiveId] });
      return true;
    } catch (err) {
      toast({ title: "Could not save", description: friendlyErrorText(err), variant: "destructive" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const validateCurrent = (): boolean => {
    const errs = validateStep(step, form);
    setAttempted((p) => new Set(p).add(step));
    if (Object.keys(errs).length > 0) {
      toast({ title: "Please fix the highlighted fields.", variant: "destructive" });
      focusFirstError(errs);
      return false;
    }
    return true;
  };

  const next = async () => {
    if (!validateCurrent()) return;
    if (step === 6 && photosBusy) {
      toast({ title: "Please wait for photos to finish uploading.", variant: "destructive" });
      return;
    }
    const ok = await persist(step);
    if (!ok) return;
    if (isNew && !effectiveId) return; // the route changes to /edit and the wizard reloads from the saved draft
    const target = returnToReview ? REVIEW_STEP : Math.min(REVIEW_STEP, step + 1);
    setReturnToReview(false);
    setMaxReached((m) => Math.max(m, target));
    goTo(target);
  };

  const saveDraftOnly = async () => {
    const ok = await persist(SAVED_STEPS);
    if (ok) toast({ title: "Draft saved", description: "You can finish this later from My profiles." });
  };

  const back = () => {
    if (step <= 1) return;
    setReturnToReview(false);
    goTo(step - 1);
  };

  const jump = (n: number) => {
    if (n === step) return;
    setReturnToReview(false);
    goTo(n);
  };

  const editFromReview = (n: number) => {
    setReturnToReview(true);
    goTo(n);
  };

  const leave = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "Leave without saving?",
        description: "Changes on this step are not saved to your profile yet. They stay on this device, and you can restore them when you come back.",
        confirmLabel: "Leave",
        cancelLabel: "Keep editing",
        destructive: true,
      });
      if (!ok) return;
    }
    navigate("/matrimony/my");
  };

  const publish = async () => {
    if (!effectiveId) return;
    if (!form.displayName.trim() || !form.dateOfBirth) {
      toast({ title: "Name and date of birth are required.", variant: "destructive" });
      editFromReview(1);
      return;
    }
    if (form.photoUrls.length === 0) {
      toast({ title: "Add at least one photo to publish.", variant: "destructive" });
      editFromReview(6);
      return;
    }
    setSaving(true);
    try {
      await matrimonyApi.updateProfile(effectiveId, buildPayloadForStep(form, SAVED_STEPS, SAVED_STEPS));
      const st = existing?.status;
      if (!st || st === "DRAFT" || st === "ARCHIVED") await matrimonyApi.activateProfile(effectiveId);
      clearLocalDraft(effectiveId);
      clearLocalDraft(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["matrimony-me"] }),
        qc.invalidateQueries({ queryKey: ["matrimony-profile", effectiveId] }),
      ]);
      setSavedSnap(JSON.stringify(form));
      setPublished(effectiveId);
    } catch (err) {
      toast({ title: "Could not publish the profile", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const restoreDraft = () => {
    if (!draftOffer) return;
    setForm(draftOffer.form);
    const s = Math.min(draftOffer.step, SAVED_STEPS);
    setStep(s);
    setMaxReached((m) => Math.max(m, s));
    setDraftOffer(null);
    toast({ title: "Your earlier entries were restored." });
  };
  const discardDraft = () => {
    clearLocalDraft(isNew ? null : effectiveId);
    setDraftOffer(null);
  };

  // ---------- Non-form states ----------
  if (!isNew && profileQ.isLoading) {
    return (
      <MatrimonyLayout title="Matrimony profile">
        <WizardSkeleton />
      </MatrimonyLayout>
    );
  }
  if (!isNew && (profileQ.isError || !existing)) {
    const notFound = profileQ.isError && friendlyError(profileQ.error).kind === "notFound";
    return (
      <MatrimonyLayout title="Matrimony profile">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          {notFound ? (
            <EmptyState icon="heart" title="Profile not found" description="This profile may have been removed." action={{ label: "Back to my profiles", onClick: () => navigate("/matrimony/my") }} />
          ) : (
            <ErrorState error={profileQ.error} onRetry={() => profileQ.refetch()} retrying={profileQ.isRefetching} />
          )}
        </div>
      </MatrimonyLayout>
    );
  }
  if (!isNew && existing && !existing.privacy) {
    return (
      <MatrimonyLayout title="Matrimony profile">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <EmptyState icon="alert" title="You cannot edit this profile" description="You can only edit profiles that you created." action={{ label: "Back to my profiles", onClick: () => navigate("/matrimony/my") }} />
        </div>
      </MatrimonyLayout>
    );
  }
  if (!inited) {
    return (
      <MatrimonyLayout title="Matrimony profile">
        <WizardSkeleton />
      </MatrimonyLayout>
    );
  }

  if (published) {
    return (
      <MatrimonyLayout title="Matrimony profile">
        <div className="mx-auto max-w-lg p-4 md:p-6">
          <div className="rise-in flex flex-col items-center rounded-2xl border border-border/60 bg-card px-6 py-10 text-center shadow-card" role="status">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-success/10 text-success">
              <CheckCircle2 className="h-10 w-10" aria-hidden />
            </div>
            <h1 className="text-2xl font-bold">{existing && existing.status !== "DRAFT" ? "Profile updated" : "Your profile is live"}</h1>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {existing && existing.status === "PAUSED"
                ? "Your changes are saved. The profile stays hidden until you turn visibility back on in its settings."
                : "Your changes are saved. Members can now find this profile, and you can start browsing matches."}
            </p>
            <div className="mt-6 flex w-full flex-col gap-3">
              <Button asChild className="press h-12">
                <Link to="/matrimony">Browse matches</Link>
              </Button>
              <Button asChild variant="outline" className="press h-12">
                <Link to={`/matrimony/${published}`}>View my profile</Link>
              </Button>
              <Button asChild variant="ghost" className="press h-12">
                <Link to="/matrimony/my">Back to my profiles</Link>
              </Button>
            </div>
          </div>
        </div>
      </MatrimonyLayout>
    );
  }

  const isReview = step === REVIEW_STEP;
  const primaryLabel = returnToReview ? "Save & return to review" : step === 6 ? "Save & review" : "Save & continue";
  const publishLabel = existing && existing.status !== "DRAFT" ? "Save changes" : "Publish profile";

  return (
    <MatrimonyLayout title={isNew ? "New profile" : "Edit profile"}>
      <div className="mx-auto max-w-2xl px-4 pb-44 md:px-6 md:pb-6">
        <div id="mx-wizard-top" className="scroll-mt-0" />
        <div className="pt-3">
          <Button type="button" variant="ghost" size="sm" className="press -ml-2 h-11 gap-2" onClick={() => void leave()}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
            My profiles
          </Button>
        </div>

        <WizardProgress
          steps={WIZARD_STEPS}
          current={step}
          maxReached={maxReached}
          onGo={jump}
          subtitle={age != null && age >= 0 && form.dateOfBirth ? `Age ${age}` : undefined}
        />

        <div className="space-y-5 pt-5">
          {draftOffer && (
            <div role="status" className="rise-in flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="font-semibold">Restore your unsaved entries?</p>
                  <p className="text-sm text-muted-foreground">We kept what you typed on this device {timeAgo(draftOffer.savedAt)}.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Button type="button" variant="outline" className="press h-11 flex-1" onClick={discardDraft}>
                  <X className="mr-1 h-4 w-4" aria-hidden /> Discard
                </Button>
                <Button type="button" className="press h-11 flex-[2]" onClick={restoreDraft}>
                  Restore
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <>
              <FormSection icon={UserRound} title="Basics" subtitle="Who this profile is for">
                <div className="space-y-2">
                  <Label id="mx-subject-l">Profile for</Label>
                  <ChoiceCards
                    labelledBy="mx-subject-l"
                    value={form.profileSubject}
                    onChange={(v) => set("profileSubject", v as MatrimonyProfileSubject)}
                    options={[
                      { value: "SELF", label: "Myself", icon: User },
                      { value: "RELATIVE", label: "Someone else", hint: "A relative or family member", icon: Users },
                    ]}
                  />
                </div>
                {form.profileSubject === "RELATIVE" && (
                  <TextField name="relativeRelation" label="Relation" placeholder="e.g. sister" value={form.relativeRelation} onChange={(v) => set("relativeRelation", v)} />
                )}
                <TextField name="displayName" label="Name" autoComplete="name" value={form.displayName} onChange={(v) => set("displayName", v)} error={errors.displayName} />
                <div className="space-y-2">
                  <Label id="mx-gender-l">Gender</Label>
                  <ChoiceChips labelledBy="mx-gender-l" value={form.gender} options={GENDERS} onChange={(v) => set("gender", v as MatrimonyGender)} />
                </div>
                <TextField
                  name="dateOfBirth"
                  label="Date of birth"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={form.dateOfBirth}
                  onChange={(v) => set("dateOfBirth", v)}
                  error={errors.dateOfBirth}
                  help="Your age is worked out from this."
                />
                <div className="space-y-2">
                  <Label id="mx-marital-l">Marital status (optional)</Label>
                  <ChoiceChips labelledBy="mx-marital-l" value={form.maritalStatus} options={MARITAL} onChange={(v) => set("maritalStatus", v)} allowClear />
                </div>
              </FormSection>

              <FormSection icon={Ruler} title="Build" subtitle="Optional, helps with matching">
                <div className="grid grid-cols-2 gap-4">
                  <TextField name="heightCm" label="Height (cm)" numeric optional placeholder="e.g. 165" value={form.heightCm} onChange={(v) => set("heightCm", v)} />
                  <TextField name="weightKg" label="Weight (kg)" numeric optional placeholder="e.g. 60" value={form.weightKg} onChange={(v) => set("weightKg", v)} />
                </div>
              </FormSection>

              <FormSection icon={MapPin} title="Where you live" subtitle="Current location">
                <TextField name="city" label="City" optional autoComplete="address-level2" value={form.city} onChange={(v) => set("city", v)} />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <TextField name="stateName" label="State" optional autoComplete="address-level1" value={form.stateName} onChange={(v) => set("stateName", v)} />
                  <TextField name="country" label="Country" optional autoComplete="country-name" value={form.country} onChange={(v) => set("country", v)} />
                </div>
              </FormSection>
            </>
          )}

          {step === 2 && (
            <>
              <FormSection icon={GraduationCap} title="Education & career" subtitle="Studies and work">
                <TextField name="education" label="Education" optional value={form.education} onChange={(v) => set("education", v)} />
                <TextField name="college" label="College / institute" optional value={form.college} onChange={(v) => set("college", v)} />
                <TextField name="profession" label="Profession" optional value={form.profession} onChange={(v) => set("profession", v)} />
                <TextField name="company" label="Company" optional value={form.company} onChange={(v) => set("company", v)} />
                <TextField name="incomeBracket" label="Income (range / bracket)" optional placeholder="e.g. 8-15 LPA" value={form.incomeBracket} onChange={(v) => set("incomeBracket", v)} help="Shown as a range, not an exact figure." />
              </FormSection>
              <FormSection icon={BookOpenText} title="Background" subtitle="Community and roots">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <TextField name="religion" label="Religion" optional value={form.religion} onChange={(v) => set("religion", v)} />
                  <TextField name="caste" label="Caste" optional value={form.caste} onChange={(v) => set("caste", v)} />
                </div>
                <TextField name="motherTongue" label="Mother tongue" optional value={form.motherTongue} onChange={(v) => set("motherTongue", v)} />
                <TextField name="nativePlace" label="Native place" optional value={form.nativePlace} onChange={(v) => set("nativePlace", v)} />
              </FormSection>
            </>
          )}

          {step === 3 && (
            <FormSection icon={Home} title="Family" subtitle="A little about your family">
              <TextField name="familyFather" label="Father / occupation" optional value={form.familyFather} onChange={(v) => set("familyFather", v)} />
              <TextField name="familyMother" label="Mother / occupation" optional value={form.familyMother} onChange={(v) => set("familyMother", v)} />
              <TextField name="familySiblings" label="Siblings" optional placeholder="e.g. 1 elder brother" value={form.familySiblings} onChange={(v) => set("familySiblings", v)} />
              <div className="space-y-2">
                <Label id="mx-ftype-l">Family type (optional)</Label>
                <ChoiceChips labelledBy="mx-ftype-l" value={form.familyType} options={FAMILY_TYPES} onChange={(v) => set("familyType", v)} allowClear />
              </div>
              <AreaField name="familyValues" label="Family values" optional rows={3} value={form.familyValues} onChange={(v) => set("familyValues", v)} />
            </FormSection>
          )}

          {step === 4 && (
            <>
              <FormSection icon={Leaf} title="Lifestyle" subtitle="Habits and interests">
                <div className="space-y-2">
                  <Label id="mx-smoking-l">Smoking</Label>
                  <ChoiceChips labelledBy="mx-smoking-l" value={form.smoking} options={HABITS} onChange={(v) => set("smoking", v as WizardForm["smoking"])} />
                </div>
                <div className="space-y-2">
                  <Label id="mx-drinking-l">Drinking</Label>
                  <ChoiceChips labelledBy="mx-drinking-l" value={form.drinking} options={HABITS} onChange={(v) => set("drinking", v as WizardForm["drinking"])} />
                </div>
                <TextField name="hobbies" label="Hobbies" optional placeholder="e.g. Reading, travel" value={form.hobbies} onChange={(v) => set("hobbies", v)} help="Separate hobbies with commas." />
              </FormSection>
              <FormSection icon={Sparkles} title="About me" subtitle="In your own words">
                <AreaField
                  name="bio"
                  label="About me"
                  optional
                  rows={6}
                  value={form.bio}
                  onChange={(v) => set("bio", v)}
                  help="Share your nature, values and what matters to you."
                />
              </FormSection>
            </>
          )}

          {step === 5 && (
            <FormSection icon={HeartHandshake} title="Partner preferences" subtitle="What you are looking for">
              <div className="grid grid-cols-2 gap-4">
                <TextField name="partnerAgeMin" label="Age from" numeric optional value={form.partnerAgeMin} onChange={(v) => set("partnerAgeMin", v)} />
                <TextField name="partnerAgeMax" label="Age to" numeric optional value={form.partnerAgeMax} onChange={(v) => set("partnerAgeMax", v)} error={errors.partnerAgeMax} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <TextField name="partnerHeightMinCm" label="Height from (cm)" numeric optional value={form.partnerHeightMinCm} onChange={(v) => set("partnerHeightMinCm", v)} />
                <TextField name="partnerHeightMaxCm" label="Height to (cm)" numeric optional value={form.partnerHeightMaxCm} onChange={(v) => set("partnerHeightMaxCm", v)} error={errors.partnerHeightMaxCm} />
              </div>
              <TextField name="partnerLocationNote" label="Location preference" optional value={form.partnerLocationNote} onChange={(v) => set("partnerLocationNote", v)} />
              <TextField name="partnerEducationNote" label="Education preference" optional value={form.partnerEducationNote} onChange={(v) => set("partnerEducationNote", v)} />
              <TextField name="partnerProfessionNote" label="Profession preference" optional value={form.partnerProfessionNote} onChange={(v) => set("partnerProfessionNote", v)} />
              <AreaField name="partnerOtherExpectations" label="Other expectations" optional rows={4} value={form.partnerOtherExpectations} onChange={(v) => set("partnerOtherExpectations", v)} />
            </FormSection>
          )}

          {step === 6 && (
            <FormSection icon={ImageIcon} title="Photos" subtitle="At least one photo is needed to publish">
              <MatrimonyPhotoManager
                photoUrls={form.photoUrls}
                primaryIndex={form.primaryPhotoIndex}
                onChange={(urls, primary) => setForm((p) => ({ ...p, photoUrls: urls, primaryPhotoIndex: primary }))}
                onBusyChange={setPhotosBusy}
              />
            </FormSection>
          )}

          {isReview && (
            <>
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-start gap-3">
                  <Heart className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                  <div>
                    <h2 className="text-lg font-semibold leading-tight">Review your profile</h2>
                    <p className="text-sm text-muted-foreground">Check everything below. Tap Edit on any section to change it.</p>
                  </div>
                </div>
              </div>
              <ProfileReview form={form} onEdit={editFromReview} />
              <Button type="button" variant="outline" className="press h-12 w-full" onClick={() => void saveDraftOnly()} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                Save as draft
              </Button>
              <FieldHelp>A draft is not shown to other members until you publish it.</FieldHelp>
            </>
          )}
        </div>
      </div>

      <StickyBar keyboardInset={keyboardInset}>
        <Button type="button" variant="outline" className="press h-12 flex-1" onClick={back} disabled={step === 1 || saving}>
          Back
        </Button>
        {isReview ? (
          <Button type="button" className="press h-12 flex-[2] gap-2" onClick={() => void publish()} disabled={saving || form.photoUrls.length === 0}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {saving ? "Publishing" : publishLabel}
          </Button>
        ) : (
          <Button type="button" className="press h-12 flex-[2] gap-2" onClick={() => void next()} disabled={saving || (step === 6 && photosBusy)}>
            {(saving || (step === 6 && photosBusy)) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {saving ? "Saving" : step === 6 && photosBusy ? "Uploading" : primaryLabel}
          </Button>
        )}
      </StickyBar>
      {confirmDialog}
    </MatrimonyLayout>
  );
}
