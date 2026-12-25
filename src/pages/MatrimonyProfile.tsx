import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  GraduationCap,
  Heart,
  Info,
  Sparkles,
  Users,
  UserRound,
  Wine,
} from "lucide-react";
import { MatrimonyLayout } from "@/components/layout/MatrimonyLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ReportContentDialog } from "@/components/dialogs/ReportContentDialog";
import { MatrimonyInterestDialog } from "@/components/dialogs/MatrimonyInterestDialog";
import {
  DetailCard,
  IdentityBlock,
  MoreProfiles,
  ProfileActionBar,
  ProfileHero,
  ProfileUnavailable,
  ProfileViewSkeleton,
  formatHeightCm,
  humanize,
  partnerAgeLine,
  partnerHeightLine,
  type RelationState,
} from "@/components/matrimony/view-parts";
import { matrimonyApi, type MatrimonyInterest } from "@/lib/api";
import { friendlyError, friendlyErrorText } from "@/lib/errors";
import { buildShareUrl } from "@/lib/shareLinks";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";

function pickRelevant(list: MatrimonyInterest[]): MatrimonyInterest | undefined {
  return list.find((i) => i.status === "ACCEPTED") ?? list.find((i) => i.status === "PENDING");
}

export default function MatrimonyProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [interestOpen, setInterestOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [favOverride, setFavOverride] = useState<boolean | null>(null);
  const viewRecorded = useRef(false);

  const { data: summary } = useQuery({
    queryKey: ["matrimony-me"],
    staleTime: 45_000,
    refetchOnWindowFocus: false,
    queryFn: () => matrimonyApi.meSummary(),
  });

  const {
    data: profile,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["matrimony-profile", id],
    queryFn: () => matrimonyApi.getProfile(id!),
    enabled: !!id,
  });

  const isOwner = !!profile?.ownerUserId && !!user?.id && profile.ownerUserId === user.id;
  const canBrowse = summary?.canBrowse === true;

  const { data: favorites } = useQuery({
    queryKey: ["matrimony-favorites"],
    queryFn: () => matrimonyApi.listFavorites(),
    enabled: !!id && canBrowse && !isOwner,
  });

  const interestsEnabled = !!id && canBrowse && !isOwner && !!profile;
  const { data: sentPage } = useQuery({
    queryKey: ["matrimony-interests", "sent"],
    queryFn: () => matrimonyApi.listInterestsSent({ page: 0, size: 100 }),
    enabled: interestsEnabled,
  });
  const { data: receivedPage } = useQuery({
    queryKey: ["matrimony-interests", "received"],
    queryFn: () => matrimonyApi.listInterestsReceived({ page: 0, size: 100 }),
    enabled: interestsEnabled,
  });

  const myProfileIds = useMemo(() => new Set((summary?.profiles ?? []).map((p) => p.id)), [summary?.profiles]);
  const activeFromId = summary?.profiles.find((p) => p.status === "ACTIVE")?.id ?? "";

  const relation: RelationState = useMemo(() => {
    if (!id) return { kind: "none" };
    const sent = pickRelevant((sentPage?.content ?? []).filter((i) => i.toProfileId === id && myProfileIds.has(i.fromProfileId)));
    const received = pickRelevant(
      (receivedPage?.content ?? []).filter((i) => i.fromProfileId === id && myProfileIds.has(i.toProfileId)),
    );
    if (sent?.status === "ACCEPTED") return { kind: "sent", status: "ACCEPTED" };
    if (received?.status === "ACCEPTED") return { kind: "received", status: "ACCEPTED" };
    if (received?.status === "PENDING") return { kind: "received", status: "PENDING" };
    if (sent?.status === "PENDING") return { kind: "sent", status: "PENDING" };
    return { kind: "none" };
  }, [id, sentPage?.content, receivedPage?.content, myProfileIds]);

  const onShortlist = favOverride ?? !!(id && favorites?.some((f) => f.id === id));

  useEffect(() => {
    viewRecorded.current = false;
    setFavOverride(null);
  }, [id]);

  useEffect(() => {
    if (!id || !profile || viewRecorded.current || isOwner || !canBrowse) return;
    viewRecorded.current = true;
    // Recording a view is background analytics: a failure must not disturb the person reading the profile.
    matrimonyApi.recordProfileView(id).catch((e) => console.warn("Could not record profile view", e));
  }, [id, profile, isOwner, canBrowse]);

  const favMutation = useMutation({
    mutationFn: () => matrimonyApi.toggleFavorite(id!),
    onMutate: () => {
      const next = !onShortlist;
      setFavOverride(next);
      return { next };
    },
    onSuccess: (_d, _v, ctx) => {
      toast({ title: ctx?.next ? "Added to shortlist" : "Removed from shortlist" });
    },
    onError: (err) => {
      setFavOverride(null);
      toast({ title: "Could not update shortlist", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matrimony-profile", id] }),
        queryClient.invalidateQueries({ queryKey: ["matrimony-search"] }),
        queryClient.invalidateQueries({ queryKey: ["matrimony-favorites"] }),
      ]);
      setFavOverride(null);
    },
  });

  const chatMutation = useMutation({
    mutationFn: async () => {
      if (!id || !activeFromId) throw new Error("Activate one of your matrimony profiles first.");
      return matrimonyApi.openConversation({ myProfileId: activeFromId, otherProfileId: id });
    },
    onSuccess: (conv) => {
      void queryClient.invalidateQueries({ queryKey: ["matrimony-conversations"] });
      navigate(`/matrimony/chats/${conv.id}`);
    },
    onError: (err) => toast({ title: "Could not open chat", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const blockMutation = useMutation({
    mutationFn: () => matrimonyApi.blockUser(profile!.ownerUserId!),
    onSuccess: () => {
      toast({ title: "Member blocked", description: "You will no longer see each other's profiles." });
      void queryClient.invalidateQueries({ queryKey: ["matrimony-search"] });
      void queryClient.invalidateQueries({ queryKey: ["matrimony-dashboard"] });
      navigate("/matrimony", { replace: true });
    },
    onError: (err) => toast({ title: "Could not block this member", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const handleBlock = async () => {
    if (!profile?.ownerUserId) return;
    const ok = await confirm({
      title: `Block ${profile.displayName}?`,
      description: "You will not see this member's profile and they will not see yours. You can unblock later.",
      confirmLabel: "Block",
      destructive: true,
    });
    if (ok) blockMutation.mutate();
  };

  if (!id) return null;

  const goBrowse = () => navigate("/matrimony");
  const errKind = error ? friendlyError(error).kind : null;
  const photos = profile?.photoUrls ?? [];

  const renderBody = () => {
    if (isLoading) return <ProfileViewSkeleton />;
    if (error) {
      if (errKind === "forbidden") return <ProfileUnavailable kind="private" onBack={goBrowse} />;
      if (errKind === "notFound") return <ProfileUnavailable kind="notFound" onBack={goBrowse} />;
      return <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />;
    }
    if (!profile) return null;

    const p = profile;
    const place = [p.city, p.state, p.country].filter(Boolean).join(", ");
    const partnerPrefs = p.partnerPreferences;

    return (
      <>
        {p.photosLimited && photos.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-secondary/15 px-4 py-3 text-sm" role="status">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <p>More photos are shown after this member accepts your interest.</p>
          </div>
        )}

        {isOwner && p.completionPercent != null && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card px-4 py-3">
            <p className="text-sm">
              Profile completion: <strong>{p.completionPercent}%</strong>
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="press min-h-[44px]" asChild>
                <Link to={`/matrimony/profile/${p.id}/edit`}>Edit profile</Link>
              </Button>
              <Button size="sm" variant="outline" className="press min-h-[44px]" asChild>
                <Link to={`/matrimony/profile/${p.id}/settings`}>Settings</Link>
              </Button>
            </div>
          </div>
        )}

        <ProfileHero name={p.displayName} photos={photos} photosLimited={p.photosLimited} onOpen={setLightboxIndex} />

        <IdentityBlock profile={p} />

        <DetailCard
          index={0}
          icon={UserRound}
          title="Basics"
          items={[
            { label: "Height", value: formatHeightCm(p.heightCm) },
            { label: "Weight", value: p.weightKg != null ? `${p.weightKg} kg` : "" },
            { label: "Marital status", value: humanize(p.maritalStatus) },
            { label: "Religion", value: p.religion },
            { label: "Caste", value: p.caste },
            { label: "Mother tongue", value: p.motherTongue },
            { label: "Lives in", value: place },
            { label: "Native place", value: p.nativePlace },
          ]}
        />

        <DetailCard
          index={1}
          icon={Users}
          title="Family"
          items={[
            { label: "Father", value: p.family.father },
            { label: "Mother", value: p.family.mother },
            { label: "Siblings", value: p.family.siblings },
            { label: "Family type", value: p.family.familyType },
            { label: "Family values", value: p.family.familyValues, wide: true },
          ]}
        />

        <DetailCard
          index={2}
          icon={GraduationCap}
          title="Education & career"
          items={[
            { label: "Education", value: p.education },
            { label: "College", value: p.college },
            { label: "Profession", value: p.profession },
            { label: "Company", value: p.company },
            { label: "Income", value: p.incomeBracket },
          ]}
        />

        <DetailCard
          index={3}
          icon={Wine}
          title="Lifestyle"
          items={[
            { label: "Smoking", value: humanize(p.smoking) },
            { label: "Drinking", value: humanize(p.drinking) },
          ]}
        >
          {p.hobbies?.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 text-xs text-muted-foreground">Hobbies and interests</p>
              <div className="flex flex-wrap gap-2">
                {p.hobbies.map((h) => (
                  <Badge key={h} variant="secondary" className="px-3 py-1 text-sm font-normal">
                    {h}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </DetailCard>

        <DetailCard
          index={4}
          icon={Heart}
          title="Partner preferences"
          items={[
            { label: "Age", value: partnerAgeLine(partnerPrefs) },
            { label: "Height", value: partnerHeightLine(partnerPrefs) },
            { label: "Education", value: partnerPrefs.educationNote },
            { label: "Profession", value: partnerPrefs.professionNote },
            { label: "Location", value: partnerPrefs.locationNote, wide: true },
            { label: "Other expectations", value: p.partnerOtherExpectations, wide: true },
          ]}
        />

        <DetailCard
          index={5}
          icon={Sparkles}
          title="About"
          items={[{ label: "In their words", value: p.bio, wide: true }]}
        />

        <MatrimonyInterestDialog
          open={interestOpen}
          onOpenChange={setInterestOpen}
          fromProfileId={activeFromId}
          toProfileId={p.id}
          profile={{
            name: p.displayName,
            avatar: p.photoUrls?.[0],
            age: p.age,
            profession: p.profession ?? "",
            city: p.city ?? "",
          }}
        />

        {!isOwner && (
          <ProfileActionBar
            relation={relation}
            canAct={canBrowse}
            noActiveProfile={!activeFromId}
            favorited={onShortlist}
            favPending={favMutation.isPending}
            messaging={chatMutation.isPending}
            canBlock={!!p.ownerUserId && !blockMutation.isPending}
            onSendInterest={() => setInterestOpen(true)}
            onMessage={() => chatMutation.mutate()}
            onToggleFavorite={() => favMutation.mutate()}
            onShare={() => setShareOpen(true)}
            onBlock={handleBlock}
            onReport={() => setReportOpen(true)}
            onReviewReceived={() => navigate("/matrimony/dashboard")}
          />
        )}
      </>
    );
  };

  return (
    <MatrimonyLayout title="Matrimony">
      <div className="p-4 md:p-6">
        <div className="mx-auto max-w-6xl">
          <div className="md:grid md:grid-cols-3 md:gap-6">
            <aside className="hidden space-y-3 md:col-span-1 md:block">
              <MoreProfiles currentId={id} layout="list" enabled={canBrowse} />
            </aside>

            <div className="space-y-4 md:col-span-2">
              <div className="md:hidden">
                <Button variant="ghost" size="sm" className="press -ml-2 min-h-[44px] gap-2" asChild>
                  <Link to="/matrimony">
                    <ChevronLeft className="h-4 w-4" />
                    Back to profiles
                  </Link>
                </Button>
              </div>

              {renderBody()}

              <div className="pt-2 md:hidden">
                <MoreProfiles currentId={id} layout="strip" enabled={canBrowse} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {profile && (
        <>
          <ImageLightbox
            images={photos.map((url, i) => ({ url, alt: `${profile.displayName}, photo ${i + 1}` }))}
            startIndex={lightboxIndex ?? 0}
            open={lightboxIndex !== null}
            onClose={() => setLightboxIndex(null)}
          />
          <ShareDialog
            open={shareOpen}
            onOpenChange={setShareOpen}
            title={`${profile.displayName}'s matrimony profile`}
            url={buildShareUrl(`/matrimony/${profile.id}`)}
          />
          <ReportContentDialog open={reportOpen} onOpenChange={setReportOpen} contentType="profile" />
        </>
      )}
      {confirmDialog}
    </MatrimonyLayout>
  );
}
