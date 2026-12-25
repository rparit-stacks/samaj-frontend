import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Calendar, ChevronRight, MapPin, Clock, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { OptimizedImage } from "./optimized-image";

interface EventCardProps {
  id: string | number;
  title: string;
  type: string;
  date: string;
  time?: string | null;
  location: string;
  attendees?: number;
  rsvpStatus?: "going" | "interested" | "not_going" | null;
  image?: string | null;
  variant?: "default" | "compact" | "calendar";
}

/** "2027-03-14" -> "Sun, 14 Mar 2027". Anything that is not a plain ISO date is shown as given. */
function formatCardDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function EventCard({
  id,
  title,
  type,
  date,
  time,
  location,
  attendees,
  rsvpStatus,
  image,
  variant = "default",
}: EventCardProps) {
  const typeColors: Record<string, string> = {
    wedding: "bg-pink-100 text-pink-700 border-pink-200",
    meeting: "bg-blue-100 text-blue-700 border-blue-200",
    cultural: "bg-purple-100 text-purple-700 border-purple-200",
    religious: "bg-amber-100 text-amber-700 border-amber-200",
    social: "bg-green-100 text-green-700 border-green-200",
  };

  const rsvpColors = {
    going: "bg-success text-success-foreground",
    interested: "bg-secondary text-secondary-foreground",
    not_going: "bg-muted text-muted-foreground",
  };

  // Parse date for calendar variant
  const dateObj = new Date(date);
  const day = dateObj.getDate();
  const month = dateObj.toLocaleDateString('en-US', { month: 'short' });

  const idStr = String(id);
  if (variant === "compact") {
    return (
      <Link 
        to={`/events/${idStr}`}
        className="press-sm flex items-center gap-3 p-3 rounded-2xl bg-card border border-border/60 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex flex-col items-center justify-center flex-shrink-0">
          <span className="text-[11px] font-semibold text-primary uppercase">{month}</span>
          <span className="text-lg font-bold text-primary leading-none">{day}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm truncate">{title}</h3>
          <p className="text-xs text-muted-foreground truncate">{(time || "") && `${time} • `}{location}</p>
        </div>
        <Badge variant="outline" className={cn("text-xs flex-shrink-0", typeColors[type.toLowerCase()] || "")}>
          {type}
        </Badge>
      </Link>
    );
  }

  if (variant === "calendar") {
    return (
      <Link 
        to={`/events/${idStr}`}
        className="press block p-2 rounded-lg bg-primary/10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <p className="text-xs font-medium text-primary truncate">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{time ?? ""}</p>
      </Link>
    );
  }

  return (
    <Link 
      to={`/events/${idStr}`}
      className="group press-sm block rounded-2xl overflow-hidden bg-card border border-border/60 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image && (
        <div className="aspect-[2/1] overflow-hidden bg-muted">
          <OptimizedImage
            src={image}
            alt={title}
            containerClassName="h-full w-full"
            className="h-full w-full object-cover"
            showSkeleton={true}
          />
        </div>
      )}
      <div className="p-4 md:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Badge variant="outline" className={cn("text-xs", typeColors[type.toLowerCase()] || "")}>
            {type}
          </Badge>
          {rsvpStatus && (
            <Badge className={cn("text-xs", rsvpColors[rsvpStatus])}>
              {rsvpStatus === "going" ? "Going" : rsvpStatus === "interested" ? "Interested" : "Not Going"}
            </Badge>
          )}
        </div>
        
        <h3 className="font-semibold text-lg leading-snug line-clamp-2">{title}</h3>
        
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span>{formatCardDate(date)}</span>
          </div>
          {(time ?? "") && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>{time}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="truncate">{location}</span>
          </div>
          {attendees !== undefined && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>{attendees} attending</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-sm font-semibold text-primary">
          <span>View details</span>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </div>
      </div>
    </Link>
  );
}
