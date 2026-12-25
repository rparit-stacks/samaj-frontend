import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Briefcase,
  CalendarClock,
  ExternalLink,
  Eye,
  IndianRupee,
  Layers,
  Mail,
  MapPin,
  Phone,
  Share2,
  Star,
  User,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { jobApi } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { buildShareUrl } from "@/lib/shareLinks";
import { jobDeadlineLabel, jobSalaryLabel, jobTypeLabel } from "@/lib/jobConstants";
import { Chip, CompanyTile, isNewJob, jobPostedLabel } from "@/components/jobs/browse-parts";
import { cn } from "@/lib/utils";

function Fact({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone?: "danger" }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("text-sm font-semibold leading-snug", tone === "danger" && "text-destructive")}>{value}</p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">{children}</div>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading job">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-start gap-4">
          <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const [shareOpen, setShareOpen] = useState(false);

  const { data: job, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["jobs", "detail", id],
    queryFn: () => jobApi.get(id!),
    enabled: !!id,
  });

  const dl = job ? jobDeadlineLabel(job.deadline) : null;
  const salary = job ? jobSalaryLabel(job.salaryMin, job.salaryMax) : null;
  const posted = job ? jobPostedLabel(job.createdAt) : null;
  const closed = !!dl && dl.text === "Closed";
  const notLive = !!job && job.status !== "APPROVED";
  const applyDisabled = closed || notLive;
  const hasApply = !!job && !!(job.applyUrl || job.contactEmail || job.contactPhone);
  const notFound = isError && friendlyError(error).kind === "notFound";

  const shareButton = job ? (
    <button
      type="button"
      aria-label="Share this job"
      onClick={() => setShareOpen(true)}
      className="press flex h-11 w-11 items-center justify-center rounded-full text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Share2 className="h-5 w-5" />
    </button>
  ) : undefined;

  const disabledReason = closed
    ? "Applications for this job are closed."
    : notLive
      ? job?.status === "REJECTED"
        ? "This listing was not approved, so applications are off."
        : "This listing is waiting for approval, so applications are off."
      : !hasApply
        ? "The poster did not add a way to apply."
        : null;

  return (
    <AppLayout title={job?.title ?? "Job"} headerActions={shareButton} backTo="/jobs">
      <div className="mx-auto w-full max-w-3xl px-4 pt-4 md:px-6">
        {isLoading && <DetailSkeleton />}

        {isError &&
          (notFound ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Briefcase className="h-7 w-7" aria-hidden />
              </div>
              <h1 className="mt-4 text-lg font-semibold">This job is no longer available</h1>
              <p className="mt-1 text-sm text-muted-foreground">It may have been filled or removed.</p>
              <Button asChild className="press mt-5 min-h-11">
                <Link to="/jobs">Browse jobs</Link>
              </Button>
            </div>
          ) : (
            <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
          ))}

        {job && (
          <div className="space-y-5 pb-4">
            {/* Header */}
            <header className="rise-in rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-start gap-4">
                <CompanyTile name={job.company} size="lg" />
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl font-bold leading-snug tracking-tight">{job.title}</h1>
                  <p className="mt-1 text-[15px] font-medium text-foreground/85">{job.company}</p>
                  {job.location && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                      {job.location}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {closed && <Chip tone="destructive">Closed</Chip>}
                {!closed && isNewJob(job.createdAt) && <Chip tone="success">New</Chip>}
                {job.featured && (
                  <Chip tone="secondary">
                    <Star className="h-3 w-3" fill="currentColor" aria-hidden /> Featured
                  </Chip>
                )}
                {job.jobType && <Chip tone="primary">{jobTypeLabel(job.jobType)}</Chip>}
                {job.category && <Chip>{job.category}</Chip>}
              </div>
              {posted && <p className="mt-3 text-xs text-muted-foreground">Posted {posted}</p>}
            </header>

            {/* Status banners */}
            {(closed || notLive) && (
              <div role="status" className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
                <div className="text-sm">
                  <p className="font-semibold text-destructive">
                    {closed ? "This job is closed" : job.status === "REJECTED" ? "Not approved" : "Pending approval"}
                  </p>
                  <p className="mt-0.5 text-foreground/80">
                    {closed
                      ? "The application deadline has passed."
                      : job.status === "REJECTED"
                        ? job.rejectionReason || "This listing was not approved."
                        : "This listing is not public yet."}
                  </p>
                </div>
              </div>
            )}

            {/* Key facts */}
            {(salary || dl || job.jobType || job.category || job.viewCount > 0) && (
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                {salary && <Fact icon={<IndianRupee className="h-4 w-4" />} label="Salary" value={salary} />}
                {job.jobType && <Fact icon={<Briefcase className="h-4 w-4" />} label="Job type" value={jobTypeLabel(job.jobType)} />}
                {job.category && <Fact icon={<Layers className="h-4 w-4" />} label="Category" value={job.category} />}
                {dl && (
                  <Fact
                    icon={<CalendarClock className="h-4 w-4" />}
                    label="Apply by"
                    value={dl.text}
                    tone={dl.urgent ? "danger" : undefined}
                  />
                )}
                {job.viewCount > 0 && <Fact icon={<Eye className="h-4 w-4" />} label="Views" value={String(job.viewCount)} />}
              </div>
            )}

            {/* Content */}
            <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
              {job.description?.trim() && <Section title="About the role">{job.description}</Section>}
              {job.requirements?.trim() && <Section title="Requirements">{job.requirements}</Section>}

              {hasApply && (
                <section className="space-y-2">
                  <h2 className="text-lg font-semibold tracking-tight">How to apply</h2>
                  <ul className="space-y-1.5 text-[15px] text-foreground/90">
                    {job.applyUrl && (
                      <li className="flex items-center gap-2">
                        <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span>Apply online on the company site</span>
                      </li>
                    )}
                    {job.contactEmail && (
                      <li className="flex items-center gap-2">
                        <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="break-all">{job.contactEmail}</span>
                      </li>
                    )}
                    {job.contactPhone && (
                      <li className="flex items-center gap-2">
                        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span>{job.contactPhone}</span>
                      </li>
                    )}
                  </ul>
                </section>
              )}
            </div>

            {/* Posted by */}
            {(job.submittedByName || job.postedByAdmin) && (
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Posted by</p>
                  <p className="truncate text-sm font-semibold">
                    {job.submittedByName || "Community admin"}
                  </p>
                </div>
              </div>
            )}

            {/* Sticky apply bar (sits above the bottom nav) */}
            <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-background/95 px-4 pb-3 pt-3 backdrop-blur md:-mx-6 md:px-6">
              {applyDisabled || !hasApply ? (
                <div className="space-y-2">
                  <Button disabled className="min-h-12 w-full">
                    Apply
                  </Button>
                  {disabledReason && (
                    <p role="status" className="text-center text-sm text-muted-foreground">
                      {disabledReason}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  {job.applyUrl ? (
                    <Button asChild className="press min-h-12 flex-1 gap-2">
                      <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                        Apply online <ExternalLink className="h-4 w-4" aria-hidden />
                      </a>
                    </Button>
                  ) : job.contactEmail ? (
                    <Button asChild className="press min-h-12 flex-1 gap-2">
                      <a href={`mailto:${job.contactEmail}`}>
                        <Mail className="h-4 w-4" aria-hidden /> Email to apply
                      </a>
                    </Button>
                  ) : (
                    <Button asChild className="press min-h-12 flex-1 gap-2">
                      <a href={`tel:${job.contactPhone!.replace(/\s/g, "")}`}>
                        <Phone className="h-4 w-4" aria-hidden /> Call to apply
                      </a>
                    </Button>
                  )}
                  {job.applyUrl && job.contactEmail && (
                    <Button asChild variant="outline" size="icon" className="press h-12 w-12 shrink-0">
                      <a href={`mailto:${job.contactEmail}`} aria-label="Email the employer">
                        <Mail className="h-5 w-5" />
                      </a>
                    </Button>
                  )}
                  {(job.applyUrl || job.contactEmail) && job.contactPhone && (
                    <Button asChild variant="outline" size="icon" className="press h-12 w-12 shrink-0">
                      <a href={`tel:${job.contactPhone.replace(/\s/g, "")}`} aria-label="Call the employer">
                        <Phone className="h-5 w-5" />
                      </a>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {job && (
        <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={job.title} url={buildShareUrl(`/jobs/${job.id}`)} />
      )}
    </AppLayout>
  );
}
