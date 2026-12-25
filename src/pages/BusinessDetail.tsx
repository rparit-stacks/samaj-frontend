import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { businessApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  Phone, Mail, Globe, MapPin, Edit2, Trash2, Star, Eye, Share2, Loader2,
  ImageIcon, MessageCircle, ChevronRight, ArrowLeft, AlertCircle, Briefcase,
} from "lucide-react";
import {
  BusinessDetailSkeleton, CategoryChip, QuickActions, initialsOf, mapsHref,
  telHref, usablePhone, waHref, websiteHref, STATUS_META,
} from "@/components/business/business-parts";
import { APP_PAGE_CONTAINER } from "@/lib/pageLayout";

function ContactRow({
  icon: Icon, label, value, href, external, tone,
}: { icon: typeof Phone; label: string; value: string; href: string; external?: boolean; tone: string }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="press-sm flex min-h-14 items-center gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-muted/60"
    >
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{label}</span>
        <span className="block break-words text-base font-medium leading-snug">{value}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/50" aria-hidden />
    </a>
  );
}

export default function BusinessDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { confirm, confirmDialog } = useConfirm();
  const [shareOpen, setShareOpen] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const { data: business, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["business", id],
    queryFn: () => businessApi.get(id!),
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: () => businessApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business"] });
      toast({ title: "Business listing deleted" });
      navigate("/business/my");
    },
    onError: (err) => toast({ title: "Could not delete the listing", description: friendlyErrorText(err), variant: "destructive" }),
  });

  const onDelete = async () => {
    if (!business) return;
    if (await confirm({
      title: "Delete this listing?",
      description: `This permanently removes "${business.name}" from the directory. This cannot be undone.`,
      confirmLabel: "Delete listing",
      destructive: true,
    })) deleteMutation.mutate();
  };

  const shell = (children: React.ReactNode, headerActions?: React.ReactNode) => (
    <AppLayout
      title="Business"
      backTo="/business"
      headerActions={headerActions}
      pullToRefresh={async () => { await refetch(); }}
    >
      <div className={cn(APP_PAGE_CONTAINER, "space-y-4")}>{children}</div>
      {confirmDialog}
    </AppLayout>
  );

  if (isLoading) return shell(<BusinessDetailSkeleton />);

  if (isError || !business) {
    return shell(
      <>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : (
          <EmptyState
            icon={<Briefcase className="h-8 w-8 text-primary" />}
            title="Business not found"
            description="This listing may have been removed."
          />
        )}
        <Button asChild variant="outline" className="press mx-auto flex min-h-11 w-fit gap-2">
          <Link to="/business"><ArrowLeft className="h-4 w-4" /> Back to directory</Link>
        </Button>
      </>,
    );
  }

  const photos = business.photos ?? [];
  const phone = usablePhone(business.phone);
  const email = (business.email ?? "").trim() || null;
  const web = websiteHref(business.website);
  const place = [business.address, business.city].filter(Boolean).join(", ");
  const hasContact = !!(phone || email || web || place);
  const meta = STATUS_META[business.status];
  const StatusIcon = meta?.icon ?? AlertCircle;

  return shell(
    <>
      {/* Hero */}
      {photos.length > 0 ? (
        <div className="space-y-2">
          <button
            type="button"
            aria-label={`View ${business.name} photos full screen`}
            onClick={() => setLightbox(0)}
            className="press-sm relative block aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/60 bg-muted shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src={photos[0]} alt={business.name} className="h-full w-full object-cover" />
            {photos.length > 1 && (
              <span className="absolute bottom-3 right-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-black/60 px-3 text-xs font-semibold text-white backdrop-blur-sm">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden /> {photos.length} photos
              </span>
            )}
          </button>
          {photos.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:mx-0 md:px-0" aria-label="Photo gallery">
              {photos.slice(1).map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  aria-label={`Open photo ${i + 2}`}
                  onClick={() => setLightbox(i + 1)}
                  className="press relative aspect-square w-20 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex aspect-[16/9] w-full items-center justify-center rounded-2xl border border-border/60 bg-primary/10 text-5xl font-bold text-primary" aria-hidden>
          {initialsOf(business.name)}
        </div>
      )}

      {/* Status banner (owners see non-approved states) */}
      {business.status !== "APPROVED" && meta && (
        <div role="status" className={cn("flex items-start gap-3 rounded-2xl border p-4", meta.tile)}>
          <StatusIcon className={cn("mt-0.5 h-5 w-5 shrink-0", meta.icontone)} aria-hidden />
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold">{meta.label}</p>
            {business.status === "PENDING" && <p className="text-muted-foreground">This listing is being reviewed and goes live once approved.</p>}
            {business.rejectionReason && <p className="text-muted-foreground">{business.rejectionReason}</p>}
          </div>
        </div>
      )}

      {/* Title */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold leading-tight tracking-tight">{business.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {business.category && <CategoryChip>{business.category}</CategoryChip>}
          {business.featured && (
            <span className="inline-flex min-h-6 items-center gap-1 rounded-full bg-secondary px-2.5 text-xs font-semibold text-secondary-foreground">
              <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
            </span>
          )}
          {business.city && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {business.city}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
            <Eye className="h-3.5 w-3.5" aria-hidden /> {business.viewCount} {business.viewCount === 1 ? "view" : "views"}
          </span>
        </div>
      </div>

      <QuickActions phone={business.phone} website={business.website} large />

      {business.description && (
        <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <h2 className="mb-2 text-lg font-semibold">About</h2>
          <p className="whitespace-pre-line break-words text-base leading-7 text-foreground/85">{business.description}</p>
        </section>
      )}

      {hasContact && (
        <section className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
          <h2 className="px-4 pb-1 pt-4 text-lg font-semibold">Contact</h2>
          <div className="divide-y divide-border/50">
            {phone && <ContactRow icon={Phone} label="Phone" value={phone} href={telHref(phone)} tone="bg-primary/10 text-primary" />}
            {phone && <ContactRow icon={MessageCircle} label="WhatsApp" value={`Message ${phone}`} href={waHref(phone)} external tone="bg-success/10 text-success" />}
            {email && <ContactRow icon={Mail} label="Email" value={email} href={`mailto:${email}`} tone="bg-accent/10 text-accent" />}
            {web && <ContactRow icon={Globe} label="Website" value={web.replace(/^https?:\/\//i, "")} href={web} external tone="bg-secondary/20 text-secondary-foreground" />}
            {place && <ContactRow icon={MapPin} label="Address" value={place} href={mapsHref(place)} external tone="bg-muted text-foreground" />}
          </div>
        </section>
      )}

      {/* Owner */}
      <section className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-primary/10">
          {business.ownerAvatar ? (
            <img src={business.ownerAvatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-base font-semibold text-primary" aria-hidden>
              {initialsOf(business.ownerName || "?")}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-medium">{business.ownerName}</p>
          <p className="text-sm text-muted-foreground">Business owner</p>
        </div>
        {business.ownerProfileKey && (
          <Button asChild variant="outline" className="press min-h-11 shrink-0 rounded-xl">
            <Link to={`/profile/${business.ownerProfileKey}`}>View profile</Link>
          </Button>
        )}
      </section>

      <Button type="button" variant="outline" className="press min-h-12 w-full gap-2 rounded-2xl" onClick={() => setShareOpen(true)}>
        <Share2 className="h-[18px] w-[18px]" /> Share this business
      </Button>

      {/* Owner actions */}
      {business.isOwner && (
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-card">
          <h2 className="text-lg font-semibold">Manage listing</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline" className="press min-h-12 gap-2 rounded-2xl">
              <Link to={`/business/${id}/edit`}><Edit2 className="h-4 w-4" /> Edit</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={onDelete}
              className="press min-h-12 gap-2 rounded-2xl border-destructive/40 text-destructive active:bg-destructive/10"
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {deleteMutation.isPending ? "Deleting" : "Delete"}
            </Button>
          </div>
        </section>
      )}

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title={business.name}
        url={`${window.location.origin}/business/${business.id}`}
      />
      <ImageLightbox
        images={photos.map((url, i) => ({ url, alt: `${business.name} photo ${i + 1}` }))}
        startIndex={lightbox ?? 0}
        open={lightbox !== null}
        onClose={() => setLightbox(null)}
      />
    </>,
    <Button variant="ghost" size="icon" className="press h-11 w-11" aria-label="Share business" onClick={() => setShareOpen(true)}>
      <Share2 className="h-5 w-5" />
    </Button>,
  );
}
