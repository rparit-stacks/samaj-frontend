import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, ChevronLeft, Eye, EyeOff, Images, Loader2, Lock, MessageCircle, Pause, Phone, Search, ShieldCheck, Users } from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { SettingsSection, SwitchRow, IconTile } from "@/components/settings/SettingsParts";
import { ChoiceCards, SettingsSkeleton } from "@/components/matrimony/form-parts";
import { STATUS_LABEL } from "@/components/matrimony/form-state";
import { matrimonyApi, type MatrimonyMessagePolicy, type MatrimonyPhotoVisibility } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { friendlyError, friendlyErrorText } from "@/lib/errors";

interface Values {
  visibleInSearch: boolean;
  paused: boolean;
  photoVis: MatrimonyPhotoVisibility;
  showContact: boolean;
  hideLastSeen: boolean;
  msgPolicy: MatrimonyMessagePolicy;
}

const INITIAL: Values = {
  visibleInSearch: true,
  paused: false,
  photoVis: "ALL",
  showContact: true,
  hideLastSeen: false,
  msgPolicy: "ALL_ACTIVE",
};

type Key = keyof Values;

export default function MatrimonySettings() {
  const { profileId } = useParams<{ profileId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [vals, setVals] = useState<Values>(INITIAL);
  const [pendingKey, setPendingKey] = useState<Key | null>(null);

  const profileQ = useQuery({
    queryKey: ["matrimony-profile", profileId],
    queryFn: () => matrimonyApi.getProfile(profileId!),
    enabled: !!profileId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const profile = profileQ.data;

  useEffect(() => {
    if (!profile || pendingKey) return;
    setVals({
      visibleInSearch: profile.privacy?.visibleInSearch ?? true,
      photoVis: profile.privacy?.photoVisibility ?? "ALL",
      showContact: profile.privacy?.showContactDetails ?? true,
      hideLastSeen: profile.privacy?.hideLastSeen ?? false,
      msgPolicy: profile.privacy?.messagePolicy ?? "ALL_ACTIVE",
      paused: profile.status === "PAUSED",
    });
  }, [profile, pendingKey]);

  // Every change is saved straight away; the request body is the same one the old Save button sent.
  const saveMutation = useMutation({
    mutationFn: ({ next }: { key: Key; next: Values; prev: Values }) => {
      const body: Record<string, unknown> = {
        visibleInSearch: !next.paused && next.visibleInSearch,
        photoVisibility: next.photoVis,
        showContactDetails: next.showContact,
        hideLastSeen: next.hideLastSeen,
        messagePolicy: next.msgPolicy,
      };
      if (next.paused) body.status = "PAUSED";
      else if (profile?.status === "PAUSED") body.status = "ACTIVE";
      return matrimonyApi.updateProfile(profileId!, body);
    },
    onSuccess: async (_d, { key, next }) => {
      toast({ title: key === "paused" ? (next.paused ? "Profile hidden" : "Profile visible again") : "Saved" });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["matrimony-profile", profileId] }),
        qc.invalidateQueries({ queryKey: ["matrimony-me"] }),
      ]);
      setPendingKey(null);
    },
    onError: (err, { prev }) => {
      setVals(prev);
      setPendingKey(null);
      toast({ title: "Could not save this setting", description: friendlyErrorText(err), variant: "destructive" });
    },
  });

  const change = <K extends Key>(key: K, value: Values[K]) => {
    if (pendingKey) return;
    const prev = vals;
    const next = { ...vals, [key]: value };
    setVals(next);
    setPendingKey(key);
    saveMutation.mutate({ key, next, prev });
  };

  const togglePause = async (pause: boolean) => {
    if (pause) {
      const ok = await confirm({
        title: "Hide this profile?",
        description:
          "It will disappear from search and browse, and no one new can send interest. Your details, photos and existing chats are kept, and you can show it again at any time.",
        confirmLabel: "Hide profile",
        destructive: true,
      });
      if (!ok) return;
    }
    change("paused", pause);
  };

  if (!profileId) return null;

  let body: React.ReactNode;
  if (profileQ.isLoading) {
    body = <SettingsSkeleton />;
  } else if (profileQ.isError || !profile) {
    const notFound = profileQ.isError && friendlyError(profileQ.error).kind === "notFound";
    body = notFound ? (
      <EmptyState icon="heart" title="Profile not found" description="This profile may have been removed." action={{ label: "Back to my profiles", onClick: () => navigate("/matrimony/my") }} />
    ) : (
      <ErrorState error={profileQ.error} onRetry={() => profileQ.refetch()} retrying={profileQ.isRefetching} />
    );
  } else if (!profile.privacy) {
    body = <EmptyState icon="alert" title="Not your profile" description="You can only change settings for your own profile." action={{ label: "Back to my profiles", onClick: () => navigate("/matrimony/my") }} />;
  } else {
    const busy = (k: Key) => pendingKey === k;
    const locked = !!pendingKey;
    body = (
      <div className="space-y-6">
        {vals.paused && (
          <div role="status" className="flex items-start gap-3 rounded-2xl border border-border bg-muted/60 p-4">
            <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            <p className="text-sm">This profile is hidden. Members cannot find it until you show it again under Hide or pause below.</p>
          </div>
        )}

        <SettingsSection id="visibility" title="Visibility" description="Who can find this profile">
          <SwitchRow
            icon={Search}
            label="Show in search / browse"
            hint={vals.paused ? "Unavailable while the profile is hidden" : "When active and not hidden"}
            checked={vals.visibleInSearch && !vals.paused}
            onChange={(v) => change("visibleInSearch", v)}
            pending={busy("visibleInSearch")}
            disabled={vals.paused || (locked && !busy("visibleInSearch"))}
          />
          <SwitchRow
            icon={Eye}
            label="Hide last seen"
            hint="Others will not see when you were last active"
            checked={vals.hideLastSeen}
            onChange={(v) => change("hideLastSeen", v)}
            pending={busy("hideLastSeen")}
            disabled={locked && !busy("hideLastSeen")}
          />
        </SettingsSection>

        <SettingsSection id="photos-contact" title="Photos and contact" description="What members can see">
          <div className="space-y-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <IconTile icon={Images} />
              <div className="min-w-0 flex-1">
                <Label id="mx-photovis-l" className="text-base font-medium">Photo visibility</Label>
                <p className="text-sm text-muted-foreground">Choose who can see your full album</p>
              </div>
              {busy("photoVis") && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
            </div>
            <ChoiceCards
              labelledBy="mx-photovis-l"
              value={vals.photoVis}
              onChange={(v) => change("photoVis", v as MatrimonyPhotoVisibility)}
              options={[
                { value: "ALL", label: "Eligible members", hint: "All photos shown to eligible members", icon: Users },
                { value: "AFTER_ACCEPTANCE", label: "After acceptance", hint: "Full album after an interest is accepted", icon: Lock },
              ]}
            />
          </div>
          <SwitchRow
            icon={Phone}
            label="Show contact details"
            hint="When you add phone or email later"
            checked={vals.showContact}
            onChange={(v) => change("showContact", v)}
            pending={busy("showContact")}
            disabled={locked && !busy("showContact")}
          />
        </SettingsSection>

        <SettingsSection id="messages" title="Messages" description="Who can start a conversation">
          <div className="space-y-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <IconTile icon={MessageCircle} />
              <div className="min-w-0 flex-1">
                <Label id="mx-msgpolicy-l" className="text-base font-medium">Who can message you</Label>
                <p className="text-sm text-muted-foreground">Applies to this profile only</p>
              </div>
              {busy("msgPolicy") && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
            </div>
            <ChoiceCards
              labelledBy="mx-msgpolicy-l"
              value={vals.msgPolicy}
              onChange={(v) => change("msgPolicy", v as MatrimonyMessagePolicy)}
              options={[
                { value: "ALL_ACTIVE", label: "Active profiles", hint: "Anyone with an active matrimony profile", icon: Users },
                { value: "ACCEPTED_ONLY", label: "After acceptance", hint: "Only after an interest is accepted", icon: CheckCheck },
              ]}
            />
          </div>
        </SettingsSection>

        <SettingsSection id="danger" title="Hide or pause" description="Take a break without losing anything" danger>
          <SwitchRow
            icon={Pause}
            label="Hide this profile"
            hint="Removes it from search. Your data and chats are kept."
            checked={vals.paused}
            onChange={(v) => void togglePause(v)}
            pending={busy("paused")}
            disabled={locked && !busy("paused")}
          />
        </SettingsSection>

        <p className="flex items-start gap-2 px-1 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Changes are saved as soon as you make them.
        </p>
      </div>
    );
  }

  return (
    <MatrimonyLayout title="Matrimony settings">
      <div className="mx-auto max-w-lg space-y-5 p-4 pb-8 md:p-6">
        <Button asChild variant="ghost" size="sm" className="press -ml-2 h-11 gap-2">
          <Link to="/matrimony/my">
            <ChevronLeft className="h-4 w-4" aria-hidden />
            My profiles
          </Link>
        </Button>
        {profile && (
          <p className="text-sm text-muted-foreground">
            {profile.displayName} · {STATUS_LABEL[profile.status] ?? profile.status}
          </p>
        )}
        {body}
      </div>
      {confirmDialog}
    </MatrimonyLayout>
  );
}
