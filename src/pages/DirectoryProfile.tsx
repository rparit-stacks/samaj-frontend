import { useState } from "react";
import type React from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import ImageLightbox from "@/components/ImageLightbox";
import {
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Link as LinkIcon,
  Briefcase,
  Droplets,
  Lock,
  ExternalLink,
  UserPlus,
  Info,
} from "lucide-react";
import { getActionHref } from "@/lib/directoryActions";
import { ContactActions, resolveContacts } from "@/components/directory/ContactActions";
import { getInitials } from "@/components/directory/directory-parts";
import { RequestContactDialog } from "@/components/dialogs/RequestContactDialog";
import { directoryApi, type DirectoryActionDto } from "@/lib/api";
import { cn } from "@/lib/utils";

function actionIcon(type: string) {
  switch ((type ?? "").toUpperCase()) {
    case "CALL": return Phone;
    case "WHATSAPP": return MessageCircle;
    case "EMAIL": return Mail;
    default: return LinkIcon;
  }
}

function DetailRow({
  icon: Icon,
  label,
  value,
  tone = "bg-primary/10 text-primary",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="break-words text-[15px] font-medium">{value}</p>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6" role="status" aria-label="Loading profile">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <Skeleton className="h-24 w-full rounded-none" />
        <div className="flex flex-col items-center gap-3 px-4 pb-5">
          <Skeleton className="-mt-12 h-24 w-24 rounded-full border-4 border-card" />
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-14 rounded-2xl" />
      </div>
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

export default function DirectoryProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [requestOpen, setRequestOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  const { data: profile, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["directory", "profile", id],
    queryFn: () => directoryApi.get(id!),
    enabled: !!id,
  });

  const refresh = async () => {
    await refetch();
  };

  if (isLoading || !id) {
    return (
      <AppLayout title="Profile" backTo="/directory">
        <ProfileSkeleton />
      </AppLayout>
    );
  }

  if (isError) {
    return (
      <AppLayout title="Profile" backTo="/directory">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        </div>
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout title="Profile" backTo="/directory">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <EmptyState
            icon="users"
            title="This profile is not available"
            description="The member may have hidden their listing or removed it."
            action={{ label: "Back to directory", onClick: () => navigate("/directory") }}
          />
        </div>
      </AppLayout>
    );
  }

  const displayName = profile.fullName?.trim() || "Member";
  const contacts = resolveContacts(profile.actions, { phone: profile.phone, email: profile.email });
  const hasContact = !!(contacts.phone || contacts.whatsapp || contacts.email);
  const extraActions: DirectoryActionDto[] = profile.actions.filter(
    (a) => !["CALL", "WHATSAPP", "EMAIL"].includes((a.type ?? "").toUpperCase()) && (a.value ?? "").trim(),
  );
  const subtitle = [profile.profession, profile.city].filter(Boolean).join(" \u2022 ");

  return (
    <AppLayout title={displayName} backTo="/directory" pullToRefresh={refresh}>
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        {/* Header */}
        <section className="rise-in overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <div className="h-24 bg-gradient-primary md:h-28" aria-hidden />
          <div className="flex flex-col items-center px-4 pb-5 text-center">
            <button
              type="button"
              disabled={!profile.photoUrl}
              onClick={() => setPhotoOpen(true)}
              aria-label={profile.photoUrl ? "View profile photo" : undefined}
              className="press -mt-12 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none"
            >
              <Avatar className="h-24 w-24 border-4 border-card shadow-lg">
                <AvatarImage src={profile.photoUrl ?? undefined} alt={displayName} />
                <AvatarFallback className="bg-primary text-2xl font-semibold text-primary-foreground">
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>
            </button>
            <h1 className="mt-3 break-words text-xl font-bold md:text-2xl">{displayName}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            {profile.bloodGroup && (
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emergency/10 px-3 py-1 text-sm font-semibold text-emergency">
                <Droplets className="h-4 w-4" aria-hidden />
                Blood group {profile.bloodGroup}
              </span>
            )}
          </div>
        </section>

        {/* Contact */}
        <section className="rise-in space-y-3" style={{ "--i": 1 } as React.CSSProperties}>
          {hasContact ? (
            <>
              <ContactActions contacts={contacts} variant="full" />
              {(contacts.phone || contacts.email) && (
                <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                  {contacts.phone && <DetailRow icon={Phone} label="Phone" value={contacts.phone} />}
                  {contacts.email && <DetailRow icon={Mail} label="Email" value={contacts.email} tone="bg-accent/10 text-accent" />}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/20 text-secondary-foreground">
                <Lock className="h-6 w-6" />
              </span>
              <div>
                <p className="font-semibold">Contact details are private</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ask {displayName} to share their number or email with you. They can approve or decline.
                </p>
              </div>
              <Button type="button" className="press min-h-12 w-full gap-2 sm:w-auto" onClick={() => setRequestOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Request contact
              </Button>
            </div>
          )}
        </section>
        <RequestContactDialog
          open={requestOpen}
          onOpenChange={setRequestOpen}
          targetUserId={profile.userId}
          targetName={displayName}
        />

        {/* About */}
        {profile.bio?.trim() && (
          <section className="rise-in rounded-2xl border border-border bg-card p-4 shadow-sm" style={{ "--i": 2 } as React.CSSProperties}>
            <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              About
            </h2>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground/90">{profile.bio}</p>
          </section>
        )}

        {/* Details */}
        {(profile.profession || profile.city) && (
          <section
            className="rise-in divide-y divide-border/50 overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            {profile.profession && <DetailRow icon={Briefcase} label="Profession" value={profile.profession} />}
            {profile.city && <DetailRow icon={MapPin} label="City" value={profile.city} tone="bg-success/10 text-success" />}
          </section>
        )}

        {/* More links */}
        {extraActions.length > 0 && (
          <section className="rise-in" style={{ "--i": 4 } as React.CSSProperties}>
            <h2 className="mb-2 px-1 text-base font-bold">More links</h2>
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              {extraActions.map((action, i) => {
                const Icon = actionIcon(action.type);
                return (
                  <a
                    key={`${action.type}-${i}`}
                    href={getActionHref(action)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "press flex min-h-14 items-center gap-3 px-4 py-2 active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      i < extraActions.length - 1 && "border-b border-border/50",
                    )}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{action.label || action.value}</span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </a>
                );
              })}
            </div>
          </section>
        )}

        <div className="flex justify-center pt-2">
          <Button asChild variant="ghost" className="press min-h-11">
            <Link to="/directory">Back to directory</Link>
          </Button>
        </div>
      </div>

      {profile.photoUrl && (
        <ImageLightbox
          images={[{ url: profile.photoUrl, alt: displayName }]}
          open={photoOpen}
          onClose={() => setPhotoOpen(false)}
        />
      )}
    </AppLayout>
  );
}
