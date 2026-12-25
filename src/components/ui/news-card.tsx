import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Pin } from "lucide-react";
import { OptimizedImage } from "./optimized-image";

interface NewsCardProps {
  id: string;
  title: string;
  summary: string;
  category: string;
  date: string;
  image?: string;
  isPinned?: boolean;
  isNew?: boolean;
  variant?: "default" | "compact" | "featured";
}

export function NewsCard({
  id,
  title,
  summary,
  category,
  date,
  image,
  isPinned,
  isNew,
  variant = "default",
}: NewsCardProps) {
  const categoryColors: Record<string, string> = {
    announcement: "bg-primary/10 text-primary border-primary/20",
    achievement: "bg-success/10 text-success border-success/20",
    event: "bg-secondary/20 text-secondary-foreground border-secondary/30",
    obituary: "bg-muted text-muted-foreground border-muted-foreground/20",
    policy: "bg-accent/10 text-accent border-accent/20",
  };

  if (variant === "compact") {
    return (
      <Link 
        to={`/news/${id}`}
        className="press-sm flex items-start gap-3 p-3 rounded-2xl bg-card border border-border/60 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {image && (
          <OptimizedImage
            src={image}
            alt={title}
            containerClassName="h-16 w-16 shrink-0 rounded-xl"
            className="h-16 w-16 object-cover"
            showSkeleton={true}
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className={cn("text-xs", categoryColors[category.toLowerCase()] || "")}>
              {category}
            </Badge>
            {isNew && (
              <Badge className="bg-secondary text-secondary-foreground text-xs">NEW</Badge>
            )}
          </div>
          <h3 className="font-semibold text-sm leading-snug line-clamp-2">{title}</h3>
          <p className="text-xs text-muted-foreground mt-1">{date}</p>
        </div>
      </Link>
    );
  }

  if (variant === "featured") {
    return (
      <Link 
        to={`/news/${id}`}
        className="group press-sm block rounded-2xl overflow-hidden bg-card border border-border/60 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {image && (
          <div className="aspect-video overflow-hidden bg-muted">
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
          <div className="flex items-center gap-2 mb-2">
            {isPinned && (
              <Badge className="gap-1 bg-primary text-primary-foreground text-xs"><Pin className="h-3 w-3" aria-hidden />Pinned</Badge>
            )}
            <Badge variant="outline" className={cn("text-xs", categoryColors[category.toLowerCase()] || "")}>
              {category}
            </Badge>
            {isNew && (
              <Badge className="bg-secondary text-secondary-foreground text-xs">NEW</Badge>
            )}
          </div>
          <h3 className="font-semibold text-lg line-clamp-2">{title}</h3>
          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{summary}</p>
          <p className="text-xs text-muted-foreground mt-3">{date}</p>
        </div>
      </Link>
    );
  }

  return (
    <Link 
      to={`/news/${id}`}
      className="group press-sm flex gap-3 md:gap-4 p-3 md:p-4 rounded-2xl bg-card border border-border/60 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image && (
        <OptimizedImage
          src={image}
          alt={title}
          containerClassName="h-24 w-24 md:h-32 md:w-32 shrink-0 rounded-xl"
          className="h-24 w-24 md:h-32 md:w-32 object-cover"
          showSkeleton={true}
        />
      )}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          {isPinned && (
            <Badge className="gap-1 bg-primary text-primary-foreground text-xs"><Pin className="h-3 w-3" aria-hidden />Pinned</Badge>
          )}
          <Badge variant="outline" className={cn("text-xs", categoryColors[category.toLowerCase()] || "")}>
            {category}
          </Badge>
          {isNew && (
            <Badge className="bg-secondary text-secondary-foreground text-xs">NEW</Badge>
          )}
        </div>
        <h3 className="font-semibold leading-snug line-clamp-2">{title}</h3>
        <p className="text-sm text-muted-foreground mt-1 line-clamp-2 flex-1">{summary}</p>
        <p className="text-xs text-muted-foreground mt-2">{date}</p>
      </div>
    </Link>
  );
}
