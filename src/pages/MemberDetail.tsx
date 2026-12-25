import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { LEGAL } from "@/lib/legalConfig";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorState } from "@/components/ui/error-state";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  Mail,
  Share2,
  Flag,
  Calendar,
  Siren,
  Pencil,
  Settings,
  Camera,
  MessageCircle,
  UserPlus,
  UserCheck,
  Clock,
  Droplets,
  Briefcase,
  RefreshCw,
  Loader2,
  Lock,
  Grid3X3,
  User as UserIcon,
  GraduationCap,
  Users,
  SearchX,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { EditProfileDialog } from "@/components/dialogs/EditProfileDialog";
import { ProfileQualifications } from "@/components/profile/ProfileQualifications";
import { RequestContactDialog } from "@/components/dialogs/RequestContactDialog";
import { ProfileSkeleton, ProfileListSkeleton } from "@/components/profile/ProfileSkeleton";
import { PhotoBusyOverlay, ProfilePhotoSheet, useProfilePhoto } from "@/components/profile/useProfilePhoto";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useAuth } from "@/context/AuthContext";
import { userApi, eventsApi, communityApi, emergencyApi, chatApi } from "@/lib/api";
import type { CommunityPost, CommunityPostMedia, EmergencyItem, EventItem, PublicProfileResponse } from "@/lib/api";
import { friendlyError, friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { buildShareUrl } from "@/lib/shareLinks";

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function postCover(post: CommunityPost): string | undefined {
  const media = post.media ?? [];
  return media.find((m) => m.type === "IMAGE")?.url ?? media[0]?.url;
}

function formatEventDate(date: string, time?: string | null): string {
  const d = new Date(date);
  const base = Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return time ? `${base} • ${time}` : base;
}

type TabKey = "about" | "posts" | "events" | "sos" | "education";

const roundBtn =
  "press flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors active:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

export default function MemberDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { user: me, refreshUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<CommunityPostMedia[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [contactRequestOpen, setContactRequestOpen] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [bioOpen, setBioOpen] = useState(false);
  const [tab, setTab] = useState<TabKey>("about");

  const { data: profile, isLoading, error, isError, refetch, isFetching } = useQuery({
    queryKey: ["publicProfile", id],
    queryFn: () => userApi.getPublicProfileByRef(id!),
    enabled: !!id,
    staleTime: 30_000,
  });

  const { data: ownerProfile } = useQuery({
    queryKey: ["profile"],
    queryFn: userApi.getProfile,
    enabled: !!me && !!profile && profile.userId === me.id,
  });

  const profileUserId = profile?.userId;
  const isOwner = !!me && !!profile && profile.userId === me.id;

  const eventsQ = useQuery({
    queryKey: ["profileEvents", profileUserId],
    queryFn: () => eventsApi.list({ organizerId: profileUserId! }),
    enabled: !!profileUserId && !!profile?.showEventsOnProfile,
  });

  const postsQ = useQuery({
    queryKey: ["profilePosts", profileUserId],
    queryFn: () => communityApi.list({ authorId: profileUserId!, page: 0, size: 24 }),
    enabled: !!profileUserId && !!profile?.showCommunityOnProfile,
  });

  const emergenciesQ = useQuery({
    queryKey: ["profileEmergencies", profileUserId],
    queryFn: () => emergencyApi.listAll({ creatorUserId: profileUserId! }),
    enabled: !!profileUserId && !!profile?.showEmergenciesOnProfile,
  });

  const { data: outgoingRequests } = useQuery({
    queryKey: ["contactRequests", "outgoing"],
    queryFn: () => userApi.getContactRequestsOutgoing(),
    enabled: !isOwner,
  });

  const connectStatus = useMemo(() => {
    if (!profileUserId || !outgoingRequests) return null;
    const match = outgoingRequests.find((r) => r.targetUserId === profileUserId);
    return match?.status ?? null;
  }, [outgoingRequests, profileUserId]);

  const events: EventItem[] = eventsQ.data ?? [];
  const posts: CommunityPost[] = postsQ.data?.content ?? [];
  const emergencies: EmergencyItem[] = emergenciesQ.data ?? [];

  const profileUrl = (() => {
    const key = profile?.profileKey;
    const path = key ? `/profile/${encodeURIComponent(key)}` : profile?.userId ? `/user/${profile.userId}` : "";
    return buildShareUrl(path);
  })();

  const patchPublic = (patch: Partial<PublicProfileResponse>) => {
    queryClient.setQueryData<PublicProfileResponse>(["publicProfile", id], (prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const afterPhotoSaved = (patch: Partial<PublicProfileResponse>) => {
    patchPublic(patch);
    queryClient.setQueryData(["profile"], (prev: object | undefined) => (prev ? { ...prev, ...patch } : prev));
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
    void queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    void queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
    void refreshUser?.();
  };

  const avatarPhoto = useProfilePhoto({
    kind: "avatar",
    hasPhoto: !!profile?.avatarUrl,
    onSaved: (url) => afterPhotoSaved({ avatarUrl: url }),
  });
  const coverPhoto = useProfilePhoto({
    kind: "cover",
    hasPhoto: !!profile?.coverImageUrl?.trim(),
    onSaved: (url) => afterPhotoSaved({ coverImageUrl: url }),
  });

  const startDirectChat = async () => {
    if (!profile?.userId) return;
    setChatLoading(true);
    try {
      const conv = await chatApi.openDirect(profile.userId);
      navigate(`/chat/${conv.id}`);
    } catch (err) {
      toast({ title: "Could not open chat", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setChatLoading(false);
    }
  };

  const goBackOrHome = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate(me ? "/directory" : "/");
  };

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: profile?.fullName || "Profile", url: profileUrl });
          return;
        } catch (err) {
          // The user closing the share sheet is not an error.
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(profileUrl);
        toast({ title: "Link copied", description: "Profile link copied to clipboard." });
      } catch {
        toast({ title: "Could not copy the link", description: profileUrl, variant: "destructive" });
      }
    } finally {
      setSharing(false);
    }
  };

  const openPost = (post: CommunityPost) => {
    const media = post.media ?? [];
    if (media.length === 0) return;
    setLightboxMedia(media);
    setLightboxIndex(0);
    setLightboxOpen(true);
  };

  const reportProfile = () => {
    // There is no report API, so open the user's mail app addressed to support instead of pretending it was sent.
    const subject = encodeURIComponent("Report a profile");
    const body = encodeURIComponent(`I want to report this profile: ${window.location.href}\n\nReason:\n`);
    window.location.href = `mailto:${LEGAL.support.email}?subject=${subject}&body=${body}`;
  };

  /* ------------------------------------------------------------------ states */
  const topBar = (
    <div className="flex items-center px-3 pt-3">
      <button type="button" onClick={goBackOrHome} className={cn(roundBtn, "bg-foreground/80")} aria-label="Back">
        <ChevronLeft className="h-6 w-6" />
      </button>
    </div>
  );

  if (isLoading || !id) {
    return (
      <AppLayout mobileHeader={<></>}>
        <div className="pb-nav-safe">
          <ProfileSkeleton />
        </div>
      </AppLayout>
    );
  }

  if (isError || !profile) {
    const kind = friendlyError(error).kind;
    return (
      <AppLayout mobileHeader={<></>}>
        <div className="pb-nav-safe mx-auto max-w-2xl">
          {topBar}
          {kind === "forbidden" ? (
            <StatusPanel
              icon={<Lock className="h-7 w-7" />}
              title="This profile is private"
              message="This member only shares their profile with approved connections."
              actionLabel="Go back"
              onAction={goBackOrHome}
            />
          ) : kind === "notFound" ? (
            <StatusPanel
              icon={<SearchX className="h-7 w-7" />}
              title="Profile not found"
              message="This member may have been removed, or the link is no longer valid."
              actionLabel="Go back"
              onAction={goBackOrHome}
            />
          ) : (
            <ErrorState error={error} onRetry={() => void refetch()} retrying={isFetching} />
          )}
        </div>
      </AppLayout>
    );
  }

  if (profile.status && profile.status !== "ACTIVE") {
    return (
      <AppLayout mobileHeader={<></>}>
        <div className="pb-nav-safe mx-auto max-w-2xl">
          {topBar}
          <StatusPanel
            icon={<Clock className="h-7 w-7" />}
            title={isOwner ? "Your profile is not active yet" : "This profile is not available"}
            message={
              isOwner
                ? "An admin needs to approve your account. Please check back later or contact the admin."
                : "This member's profile is not active right now."
            }
            actionLabel={isFetching ? "Refreshing…" : "Refresh"}
            actionIcon={<RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />}
            onAction={() => void refetch()}
            disabled={isFetching}
          />
        </div>
      </AppLayout>
    );
  }

  /* --------------------------------------------------------------- populated */
  const displayName = profile.fullName || "Member";
  const initials = initialsOf(displayName);
  const coverUrl = coverPhoto.preview ?? (profile.coverImageUrl?.trim() || "");
  const avatarSrc = avatarPhoto.preview ?? profile.avatarUrl ?? undefined;
  const bio = profile.bio?.trim() ?? "";
  const bioLong = bio.length > 140 || bio.split("\n").length > 3;
  const identity = [profile.profession, profile.city].filter(Boolean) as string[];
  const lockedFromVisitor = !isOwner && profile.privateProfile;

  const stats: { key: TabKey; label: string; value: number }[] = [];
  if (profile.showCommunityOnProfile && postsQ.data) {
    stats.push({ key: "posts", label: "Posts", value: postsQ.data.totalElements ?? posts.length });
  }
  if (profile.showEventsOnProfile && eventsQ.data) stats.push({ key: "events", label: "Events", value: events.length });
  if (profile.showEmergenciesOnProfile && emergenciesQ.data) stats.push({ key: "sos", label: "SOS", value: emergencies.length });

  const connectLabel =
    connectStatus === "PENDING" ? "Request sent" : connectStatus === "APPROVED" ? "Connected" : "Connect";
  const ConnectIcon = connectStatus === "APPROVED" ? UserCheck : connectStatus === "PENDING" ? Clock : UserPlus;

  const tabs: { key: TabKey; label: string; icon: ReactNode }[] = [
    { key: "about", label: "About", icon: <UserIcon className="h-4 w-4" /> },
    { key: "posts", label: "Posts", icon: <Grid3X3 className="h-4 w-4" /> },
    { key: "events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
    { key: "sos", label: "SOS", icon: <Siren className="h-4 w-4" /> },
    ...(isOwner ? [{ key: "education" as TabKey, label: "Education", icon: <GraduationCap className="h-4 w-4" /> }] : []),
  ];

  const details: { icon: ReactNode; label: string; value: string; href?: string }[] = [];
  if (profile.profession) details.push({ icon: <Briefcase className="h-4 w-4" />, label: "Profession", value: profile.profession });
  if (profile.city) details.push({ icon: <MapPin className="h-4 w-4" />, label: "City", value: profile.city });
  if (profile.bloodGroup) details.push({ icon: <Droplets className="h-4 w-4" />, label: "Blood group", value: profile.bloodGroup });
  if (profile.phone) details.push({ icon: <Phone className="h-4 w-4" />, label: "Phone", value: profile.phone, href: `tel:${profile.phone}` });
  if (profile.email) details.push({ icon: <Mail className="h-4 w-4" />, label: "Email", value: profile.email, href: `mailto:${profile.email}` });
  const family = profile.familyMembers ?? [];

  return (
    <AppLayout mobileHeader={<></>}>
      <div className="pb-nav-safe">
        <div className="mx-auto w-full max-w-2xl">
          {/* Cover */}
          <div className="relative h-40 w-full overflow-hidden bg-primary sm:h-52 md:rounded-b-3xl">
            {coverUrl ? (
              <img
                key={coverUrl}
                src={coverUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                decoding="async"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.opacity = "0";
                }}
              />
            ) : null}
            {coverUrl ? (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent" />
            ) : (
              <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-primary via-primary/90 to-secondary/80" />
            )}
            <PhotoBusyOverlay busy={coverPhoto.busy} />

            <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-3 pt-3">
              <button type="button" onClick={goBackOrHome} className={roundBtn} aria-label="Back">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => void handleShare()} className={roundBtn} aria-label="Share profile" disabled={sharing}>
                  {sharing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Share2 className="h-5 w-5" />}
                </button>
                {isOwner && (
                  <Link to="/settings" className={roundBtn} aria-label="Settings">
                    <Settings className="h-5 w-5" />
                  </Link>
                )}
              </div>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={coverPhoto.openSheet}
                disabled={!!coverPhoto.busy}
                className={cn(roundBtn, "absolute bottom-3 right-3 z-20 h-11 w-auto gap-2 px-4 text-sm font-medium")}
                aria-label="Change cover photo"
              >
                <Camera className="h-4 w-4" />
                <span className="hidden min-[380px]:inline">Cover</span>
              </button>
            )}
          </div>

          <div className="px-4">
            {/* Avatar */}
            <div className="relative -mt-12 h-24 w-24">
              <div className="relative h-24 w-24 overflow-hidden rounded-full ring-4 ring-background shadow-md">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={avatarSrc} alt={displayName} className="object-cover" />
                  <AvatarFallback className="bg-primary text-3xl font-semibold text-primary-foreground">{initials}</AvatarFallback>
                </Avatar>
                <PhotoBusyOverlay busy={avatarPhoto.busy} round />
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={avatarPhoto.openSheet}
                  disabled={!!avatarPhoto.busy}
                  className="press absolute -bottom-1 -right-1 flex h-11 w-11 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Change profile photo"
                >
                  <Camera className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Identity */}
            <div className="mt-3 space-y-1.5">
              <h1 className="break-words text-2xl font-bold leading-tight tracking-tight">{displayName}</h1>
              {identity.length > 0 && (
                <p className="text-[15px] text-muted-foreground">{identity.join(" • ")}</p>
              )}
              {bio && (
                <div>
                  <p className={cn("whitespace-pre-line text-[15px] leading-relaxed text-foreground/90", bioLong && !bioOpen && "line-clamp-3")}>
                    {bio}
                  </p>
                  {bioLong && (
                    <button
                      type="button"
                      onClick={() => setBioOpen((v) => !v)}
                      className="tap-target -ml-1 px-1 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                      aria-expanded={bioOpen}
                    >
                      {bioOpen ? "Show less" : "More"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Stats */}
            {stats.length > 0 && (
              <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
                {stats.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setTab(s.key)}
                    className="press-sm flex min-h-16 flex-col items-center justify-center rounded-2xl border border-border bg-card px-2 py-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="text-xl font-bold tabular-nums leading-none">{s.value}</span>
                    <span className="mt-1 text-xs text-muted-foreground">{s.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="mt-4 space-y-3">
              {isOwner ? (
                <div className="grid grid-cols-2 gap-3">
                  <Button className="press h-12 text-base" onClick={() => setEditProfileOpen(true)}>
                    <Pencil className="h-4 w-4" />
                    Edit profile
                  </Button>
                  <Button variant="outline" className="press h-12 text-base" onClick={() => void handleShare()} disabled={sharing}>
                    {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                    Share profile
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Button className="press h-12 text-base" disabled={chatLoading} onClick={() => void startDirectChat()}>
                      {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                      {chatLoading ? "Opening…" : "Message"}
                    </Button>
                    <Button
                      variant="secondary"
                      className="press h-12 text-base"
                      disabled={connectStatus === "PENDING" || connectStatus === "APPROVED"}
                      onClick={() => setContactRequestOpen(true)}
                    >
                      <ConnectIcon className="h-4 w-4" />
                      {connectLabel}
                    </Button>
                  </div>
                  {(profile.phone || profile.email) && (
                    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${[profile.phone, profile.email].filter(Boolean).length}, minmax(0, 1fr))` }}>
                      {profile.phone && (
                        <Button variant="outline" asChild className="press h-12 text-base">
                          <a href={`tel:${profile.phone}`}>
                            <Phone className="h-4 w-4" />
                            Call
                          </a>
                        </Button>
                      )}
                      {profile.email && (
                        <Button variant="outline" asChild className="press h-12 text-base">
                          <a href={`mailto:${profile.email}`}>
                            <Mail className="h-4 w-4" />
                            Email
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="mt-5 w-full">
            <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
              <TabsList className="scrollbar-hide flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 px-2">
                {tabs.map((t) => (
                  <TabsTrigger
                    key={t.key}
                    value={t.key}
                    className="press relative h-12 min-w-[84px] flex-1 gap-1.5 rounded-none bg-transparent px-3 text-sm font-semibold text-muted-foreground shadow-none after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:origin-center after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform after:duration-200 data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:scale-x-100"
                  >
                    {t.icon}
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* About */}
            <TabsContent value="about" className="mt-0 space-y-4 px-4 py-4 focus-visible:outline-none">
              {lockedFromVisitor && (
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/50 p-4">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    This member keeps their details private. Send a connect request to ask for their contact details.
                  </p>
                </div>
              )}
              {details.length > 0 ? (
                <Card title="Details">
                  <ul className="divide-y divide-border">
                    {details.map((d) => (
                      <DetailRow key={d.label} {...d} />
                    ))}
                  </ul>
                </Card>
              ) : (
                !lockedFromVisitor && (
                  <TabEmpty
                    icon={<UserIcon className="h-6 w-6" />}
                    title={isOwner ? "Your profile is empty" : "No details shared"}
                    message={isOwner ? "Add your profession, city and a short bio so members can know you." : "This member has not added any details yet."}
                    action={isOwner ? <Button className="mt-4 h-11" onClick={() => setEditProfileOpen(true)}><Pencil className="h-4 w-4" />Edit profile</Button> : undefined}
                  />
                )
              )}
              {family.length > 0 && (
                <Card title="Family" icon={<Users className="h-4 w-4" />}>
                  <ul className="divide-y divide-border">
                    {family.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="flex items-center gap-3 py-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary/20 text-sm font-semibold text-secondary-foreground">
                          {initialsOf(f.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{f.name}</p>
                          <p className="truncate text-sm capitalize text-muted-foreground">{f.relation?.toLowerCase()}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </TabsContent>

            {/* Posts */}
            <TabsContent value="posts" className="mt-0 px-4 py-4 focus-visible:outline-none">
              {!profile.showCommunityOnProfile ? (
                <TabEmpty icon={<Lock className="h-6 w-6" />} title="Posts are hidden" message="This member chose not to show posts on their profile." />
              ) : postsQ.isLoading ? (
                <ProfileListSkeleton grid />
              ) : postsQ.isError ? (
                <ErrorState compact error={postsQ.error} onRetry={() => void postsQ.refetch()} retrying={postsQ.isRefetching} />
              ) : posts.length === 0 ? (
                <TabEmpty
                  icon={<Grid3X3 className="h-6 w-6" />}
                  title="No posts yet"
                  message={isOwner ? "Share your first moment with the community." : "This member has not posted anything yet."}
                  action={isOwner ? <Button asChild className="mt-4 h-11"><Link to="/feeds">Create a post</Link></Button> : undefined}
                />
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {posts.map((post, i) => {
                    const cover = postCover(post);
                    const hasMedia = (post.media ?? []).length > 0;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        className="press-sm rise-in relative aspect-square overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
                        onClick={() => (hasMedia ? openPost(post) : navigate("/feeds"))}
                        aria-label={hasMedia ? "Open post photo" : "Open feed"}
                      >
                        {cover ? (
                          <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-primary/5 p-2 text-center text-xs leading-snug text-foreground/80">
                            <span className="line-clamp-5">{post.content}</span>
                          </div>
                        )}
                        {(post.media ?? []).length > 1 && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-black/60 px-1 text-xs font-semibold text-white">
                            {post.media.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* Events */}
            <TabsContent value="events" className="mt-0 px-4 py-4 focus-visible:outline-none">
              {!profile.showEventsOnProfile ? (
                <TabEmpty icon={<Lock className="h-6 w-6" />} title="Events are hidden" message="This member chose not to show events on their profile." />
              ) : eventsQ.isLoading ? (
                <ProfileListSkeleton />
              ) : eventsQ.isError ? (
                <ErrorState compact error={eventsQ.error} onRetry={() => void eventsQ.refetch()} retrying={eventsQ.isRefetching} />
              ) : events.length === 0 ? (
                <TabEmpty
                  icon={<Calendar className="h-6 w-6" />}
                  title="No events yet"
                  message={isOwner ? "Events you organise will show up here." : "This member has not organised any events."}
                  action={isOwner ? <Button asChild className="mt-4 h-11"><Link to="/events">Browse events</Link></Button> : undefined}
                />
              ) : (
                <div className="space-y-2.5">
                  {events.slice(0, 20).map((ev, i) => (
                    <LinkRow
                      key={ev.id}
                      to={`/events/${ev.id}`}
                      index={i}
                      icon={<Calendar className="h-5 w-5 text-primary" />}
                      tint="bg-primary/10"
                      title={ev.title}
                      subtitle={`${formatEventDate(ev.date, ev.time)}${ev.location ? ` • ${ev.location}` : ""}`}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            {/* SOS */}
            <TabsContent value="sos" className="mt-0 px-4 py-4 focus-visible:outline-none">
              {!profile.showEmergenciesOnProfile ? (
                <TabEmpty icon={<Lock className="h-6 w-6" />} title="SOS posts are hidden" message="This member chose not to show SOS posts on their profile." />
              ) : emergenciesQ.isLoading ? (
                <ProfileListSkeleton />
              ) : emergenciesQ.isError ? (
                <ErrorState compact error={emergenciesQ.error} onRetry={() => void emergenciesQ.refetch()} retrying={emergenciesQ.isRefetching} />
              ) : emergencies.length === 0 ? (
                <TabEmpty icon={<Siren className="h-6 w-6" />} title="No SOS posts" message={isOwner ? "Emergency requests you raise will show up here." : "This member has not raised any SOS requests."} />
              ) : (
                <div className="space-y-2.5">
                  {emergencies.slice(0, 20).map((em, i) => (
                    <LinkRow
                      key={em.id}
                      to={`/emergency/${em.id}`}
                      index={i}
                      icon={<Siren className="h-5 w-5 text-destructive" />}
                      tint="bg-destructive/10"
                      title={em.title}
                      subtitle={`${em.status.toLowerCase().replace(/_/g, " ")}${em.city ? ` • ${em.city}` : ""}`}
                      capitalizeSub
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            {isOwner && (
              <TabsContent value="education" className="mt-0 px-4 py-4 focus-visible:outline-none">
                <ProfileQualifications />
              </TabsContent>
            )}
          </Tabs>

          {!isOwner && (
            <div className="px-4 pb-6 pt-2 text-center">
              <Button variant="ghost" className="h-11 gap-2 text-sm text-muted-foreground" onClick={reportProfile}>
                <Flag className="h-4 w-4" />
                Report this profile
              </Button>
            </div>
          )}
        </div>
      </div>

      {!isOwner && (
        <RequestContactDialog
          open={contactRequestOpen}
          onOpenChange={setContactRequestOpen}
          targetUserId={profile.userId}
          targetName={displayName}
          onSuccess={() => void queryClient.invalidateQueries({ queryKey: ["contactRequests", "outgoing"] })}
        />
      )}

      {isOwner && (
        <>
          <EditProfileDialog
            open={editProfileOpen}
            onOpenChange={setEditProfileOpen}
            profile={ownerProfile ?? null}
            user={me}
            onProfileUpdated={(updated) => {
              if (updated) {
                queryClient.setQueryData(["profile"], updated);
                patchPublic({
                  avatarUrl: updated.avatarUrl ?? null,
                  ...(updated.coverImageUrl !== undefined ? { coverImageUrl: updated.coverImageUrl ?? null } : {}),
                });
              }
              void queryClient.invalidateQueries({ queryKey: ["publicProfile", id] });
            }}
          />
          <ProfilePhotoSheet c={avatarPhoto} />
          <ProfilePhotoSheet c={coverPhoto} />
        </>
      )}

      <ImageLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        media={lightboxMedia.map((m) => ({ id: m.id, url: m.url, type: m.type }))}
        initialIndex={lightboxIndex}
      />
    </AppLayout>
  );
}

function Card({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rise-in rounded-2xl border border-border bg-card px-4 py-3 shadow-sm">
      <h2 className="flex items-center gap-2 pb-1 pt-1 text-base font-semibold">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function DetailRow({ icon, label, value, href }: { icon: ReactNode; label: string; value: string; href?: string }) {
  const body = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="break-words text-[15px] font-medium">{value}</p>
      </div>
      {href && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
    </>
  );
  return (
    <li>
      {href ? (
        <a href={href} className="press-sm flex min-h-14 items-center gap-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
          {body}
        </a>
      ) : (
        <div className="flex min-h-14 items-center gap-3 py-2">{body}</div>
      )}
    </li>
  );
}

function LinkRow({
  to,
  icon,
  tint,
  title,
  subtitle,
  index,
  capitalizeSub,
}: {
  to: string;
  icon: ReactNode;
  tint: string;
  title: string;
  subtitle: string;
  index: number;
  capitalizeSub?: boolean;
}) {
  return (
    <Link
      to={to}
      className="press-sm rise-in flex min-h-[72px] items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tint)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{title}</p>
        <p className={cn("truncate text-sm text-muted-foreground", capitalizeSub && "capitalize")}>{subtitle}</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function TabEmpty({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="rise-in flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">{icon}</div>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}

function StatusPanel({
  icon,
  title,
  message,
  actionLabel,
  actionIcon,
  onAction,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  actionLabel: string;
  actionIcon?: ReactNode;
  onAction: () => void;
  disabled?: boolean;
}) {
  return (
    <div role="status" className="rise-in flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">{icon}</div>
      <p className="text-lg font-semibold">{title}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-2 h-12 px-6" onClick={onAction} disabled={disabled}>
        {actionIcon}
        {actionLabel}
      </Button>
    </div>
  );
}
