import type React from "react";
import { Link } from "react-router-dom";
import { ChevronRight, MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ContactActions, resolveContacts } from "@/components/directory/ContactActions";
import type { DirectoryProfileSummary } from "@/lib/api";

export function getInitials(name: string): string {
  return name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "M";
}

export type DirectoryViewMode = "grid" | "list";

const stagger = (i: number) => ({ "--i": Math.min(i, 8) }) as React.CSSProperties;

/** Grid tile: avatar, name, city, quick actions. Stays 2 columns only when 3 round buttons fit. */
export function DirectoryGridCard({ member, index = 0 }: { member: DirectoryProfileSummary; index?: number }) {
  const name = member.fullName?.trim() || "Member";
  return (
    <div
      className="rise-in flex h-full flex-col items-center gap-3 rounded-2xl border border-border bg-card p-3 text-center shadow-sm"
      style={stagger(index)}
    >
      <Link
        to={`/directory/${member.userId}`}
        className="press-sm flex w-full min-w-0 flex-col items-center gap-2 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="h-16 w-16 ring-2 ring-primary/10">
          <AvatarImage src={member.photoUrl ?? undefined} alt={name} />
          <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">{getInitials(name)}</AvatarFallback>
        </Avatar>
        <div className="w-full min-w-0">
          <p className="truncate text-[15px] font-semibold leading-tight">{name}</p>
          {member.city && (
            <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{member.city}</span>
            </p>
          )}
        </div>
      </Link>
      <ContactActions contacts={resolveContacts(member.actions)} className="mt-auto justify-center" />
    </div>
  );
}

/** List row: whole top part opens the profile; quick actions sit underneath. */
export function DirectoryListRow({
  member,
  last,
  index = 0,
}: {
  member: DirectoryProfileSummary;
  last?: boolean;
  index?: number;
}) {
  const name = member.fullName?.trim() || "Member";
  const contacts = resolveContacts(member.actions);
  const hasActions = !!(contacts.phone || contacts.whatsapp || contacts.email);
  return (
    <div className={cn("px-3 py-2", !last && "border-b border-border/50")} style={index < 8 ? stagger(index) : undefined}>
      <Link
        to={`/directory/${member.userId}`}
        className="press flex min-h-[56px] items-center gap-3 rounded-xl active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="h-12 w-12 shrink-0">
          <AvatarImage src={member.photoUrl ?? undefined} alt={name} />
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">{getInitials(name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{name}</p>
          {member.city && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{member.city}</span>
            </p>
          )}
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
      {hasActions && <ContactActions contacts={contacts} className="mt-1 pb-1 pl-[60px]" />}
    </div>
  );
}

/** Skeleton that matches DirectoryGridCard / DirectoryListRow sizes. */
export function DirectorySkeleton({ mode, count = 8 }: { mode: DirectoryViewMode; count?: number }) {
  if (mode === "grid") {
    return (
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" role="status" aria-label="Loading members">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <Skeleton className="mt-1 h-16 w-16 rounded-full" />
            <div className="flex w-full flex-col items-center gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/3" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-11 w-11 rounded-full" />
              <Skeleton className="h-11 w-11 rounded-full" />
              <Skeleton className="h-11 w-11 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card" role="status" aria-label="Loading members">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cn("px-3 py-2", i < count - 1 && "border-b border-border/50")}>
          <div className="flex min-h-[56px] items-center gap-3">
            <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3.5 w-1/4" />
            </div>
          </div>
          <div className="mt-1 flex gap-2 pb-1 pl-[60px]">
            <Skeleton className="h-11 w-11 rounded-full" />
            <Skeleton className="h-11 w-11 rounded-full" />
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
