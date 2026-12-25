import { Building2, CalendarClock, Eye, Globe, IndianRupee, Mail, MapPin, Phone, Tag } from "lucide-react";
import type { JobDetailDto } from "@/lib/api";
import { jobDeadlineLabel, jobSalaryLabel, jobTypeLabel } from "@/lib/jobConstants";
import { formatManageDate } from "@/components/jobs/manage-status";
import { cn } from "@/lib/utils";

function Fact({ icon: Icon, children, urgent }: { icon: React.ElementType; children: React.ReactNode; urgent?: boolean }) {
  return (
    <li className={cn("flex items-center gap-3 text-sm", urgent && "font-medium text-destructive")}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{text}</p>
    </section>
  );
}

/** Read-only copy of the listing, laid out the way members see it on the job board. */
export function ManageJobPreview({ job }: { job: JobDetailDto }) {
  const salary = jobSalaryLabel(job.salaryMin, job.salaryMax);
  const dl = jobDeadlineLabel(job.deadline);
  const deadlineDate = formatManageDate(job.deadline);
  const hasApply = !!(job.applyUrl?.trim() || job.contactEmail?.trim() || job.contactPhone?.trim());

  return (
    <article className="space-y-5 rounded-2xl border border-border/60 bg-card p-4 shadow-card md:p-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-bold leading-tight">{job.title}</h2>
        <p className="flex items-center gap-2 text-muted-foreground">
          <Building2 className="h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{job.company}</span>
        </p>
        {(job.jobType || job.category) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {job.jobType && <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">{jobTypeLabel(job.jobType)}</span>}
            {job.category && <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium text-foreground">{job.category}</span>}
          </div>
        )}
      </header>

      <ul className="space-y-3">
        {job.location && <Fact icon={MapPin}>{job.location}</Fact>}
        {salary && <Fact icon={IndianRupee}>{salary} per year</Fact>}
        {deadlineDate && (
          <Fact icon={CalendarClock} urgent={!!dl?.urgent}>
            Apply by {deadlineDate}
            {dl ? ` (${dl.text})` : ""}
          </Fact>
        )}
        {job.status === "APPROVED" && typeof job.viewCount === "number" && (
          <Fact icon={Eye}>
            {job.viewCount} {job.viewCount === 1 ? "view" : "views"}
          </Fact>
        )}
        {job.featured && <Fact icon={Tag}>Featured listing</Fact>}
      </ul>

      <TextBlock title="About the role" text={job.description} />
      {job.requirements?.trim() && <TextBlock title="Skills and requirements" text={job.requirements} />}

      {hasApply && (
        <section className="space-y-3">
          <h3 className="text-base font-semibold">How to apply</h3>
          <ul className="space-y-3">
            {job.applyUrl?.trim() && (
              <Fact icon={Globe}>
                <a href={job.applyUrl} rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                  {job.applyUrl}
                </a>
              </Fact>
            )}
            {job.contactEmail?.trim() && (
              <Fact icon={Mail}>
                <a href={`mailto:${job.contactEmail}`} className="text-primary underline-offset-2 hover:underline">
                  {job.contactEmail}
                </a>
              </Fact>
            )}
            {job.contactPhone?.trim() && (
              <Fact icon={Phone}>
                <a href={`tel:${job.contactPhone}`} className="text-primary underline-offset-2 hover:underline">
                  {job.contactPhone}
                </a>
              </Fact>
            )}
          </ul>
        </section>
      )}
    </article>
  );
}
