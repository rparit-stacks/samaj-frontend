import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, ExternalLink, Share2, Trophy } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { useAuth } from "@/context/AuthContext";
import { achieversApi, type AchievementFieldItem } from "@/lib/api";
import { AchievementDetailSkeleton, StatusChip } from "@/components/achievements/AchievementParts";
import {
  achievedDateOf, categoryOf, descriptionOf, extraFieldsOf, initialsOf, photosOf,
} from "@/components/achievements/achievement-utils";

function ExtraField({ f }: { f: AchievementFieldItem }) {
  const type = (f.type || "").toUpperCase();
  const label = f.label || "Detail";
  let value: React.ReactNode;
  if (type === "LINK") {
    value = (
      <a href={f.value} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 break-all text-[15px] font-medium text-primary underline-offset-2 hover:underline">
        {f.value} <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
      </a>
    );
  } else if (type === "DATE") {
    const d = new Date(f.value);
    value = <p className="text-[15px] text-foreground">{Number.isNaN(d.getTime()) ? f.value : d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>;
  } else {
    value = <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">{f.value}</p>;
  }
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function AchievementDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const query = useQuery({
    queryKey: ["achievers", "detail", id],
    queryFn: () => achieversApi.get(id!),
    enabled: !!id,
  });
  const data = query.data;

  if (query.isLoading) {
    return (
      <AppLayout title="Achievement">
        <AchievementDetailSkeleton />
      </AppLayout>
    );
  }
  if (query.isError || !data) {
    return (
      <AppLayout title="Achievement">
        <div className="mx-auto max-w-2xl p-4 md:p-6">
          <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isRefetching} />
        </div>
      </AppLayout>
    );
  }

  const photos = photosOf(data);
  const description = descriptionOf(data);
  const date = achievedDateOf(data);
  const category = categoryOf(data);
  const extras = extraFieldsOf(data);
  const isOwner = !!user?.id && user.id === data.userId;
  const showStatus = isOwner || data.status?.toUpperCase() !== "APPROVED";

  return (
    <AppLayout title="Achievement">
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-24 md:p-6">
        {photos.length > 0 && (
          <div className="space-y-2">
            <button
              type="button"
              aria-label="View photo full screen"
              onClick={() => setLightbox(0)}
              className="press-sm block w-full overflow-hidden rounded-2xl bg-muted shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img src={photos[0]} alt={`${data.headline}${data.userName ? `, ${data.userName}` : ""}`} className="aspect-[4/3] w-full object-cover" />
            </button>
            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {photos.slice(1, 5).map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    aria-label={`View photo ${i + 2} full screen`}
                    onClick={() => setLightbox(i + 1)}
                    className="press overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <img src={src} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/25 px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              <Trophy className="h-3.5 w-3.5" aria-hidden /> Achievement
            </span>
            {category && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{category}</span>}
            {showStatus && <StatusChip status={data.status} />}
          </div>
          <h1 className="text-2xl font-bold leading-tight text-foreground">{data.headline}</h1>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden>
              {data.userAvatarUrl ? <img src={data.userAvatarUrl} alt="" className="h-full w-full object-cover" /> : initialsOf(data.userName || "")}
            </div>
            <div className="min-w-0">
              {data.userProfileKey ? (
                <Link to={`/profile/${encodeURIComponent(data.userProfileKey)}`} className="inline-flex min-h-11 items-center truncate text-base font-semibold text-primary hover:underline">
                  {data.userName}
                </Link>
              ) : (
                <p className="truncate text-base font-semibold">{data.userName}</p>
              )}
              {date && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  {date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              )}
            </div>
          </div>
          {data.status?.toUpperCase() === "REJECTED" && data.rejectionReason && isOwner && (
            <p role="status" className="rounded-xl bg-destructive/5 px-4 py-3 text-sm text-foreground">
              <span className="font-semibold">Why it was not published: </span>
              {data.rejectionReason}
            </p>
          )}
        </header>

        {description && (
          <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-card">
            <p className="whitespace-pre-wrap text-base leading-relaxed text-foreground/90">{description}</p>
          </section>
        )}

        {extras.length > 0 && (
          <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-card">
            <h2 className="text-lg font-semibold">More details</h2>
            <dl className="space-y-4 divide-y divide-border/50 [&>div:not(:first-child)]:pt-4">
              {extras.map((f) => (
                <ExtraField key={f.id} f={f} />
              ))}
            </dl>
          </section>
        )}

        <Button variant="outline" className="press min-h-12 w-full gap-2" onClick={() => setShareOpen(true)}>
          <Share2 className="h-4 w-4" aria-hidden /> Share
        </Button>
      </div>

      <ImageLightbox
        images={photos.map((url) => ({ url, alt: data.headline }))}
        startIndex={lightbox ?? 0}
        open={lightbox !== null}
        onClose={() => setLightbox(null)}
      />
      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={data.headline} url={`${window.location.origin}/achievements/${data.id}`} />
    </AppLayout>
  );
}
