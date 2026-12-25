import { ReactNode } from "react";
import { Button } from "./button";
import { cn } from "@/lib/utils";
import { 
  Search, Users, Calendar, FileText, Image, 
  MessageSquare, Heart, AlertCircle, Inbox,
  FolderOpen, Newspaper, Bell
} from "lucide-react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

const defaultIcons: Record<string, ReactNode> = {
  search: <Search className="h-8 w-8 text-primary" />,
  users: <Users className="h-8 w-8 text-primary" />,
  calendar: <Calendar className="h-8 w-8 text-primary" />,
  file: <FileText className="h-8 w-8 text-primary" />,
  image: <Image className="h-8 w-8 text-primary" />,
  message: <MessageSquare className="h-8 w-8 text-primary" />,
  heart: <Heart className="h-8 w-8 text-primary" />,
  alert: <AlertCircle className="h-8 w-8 text-primary" />,
  inbox: <Inbox className="h-8 w-8 text-primary" />,
  folder: <FolderOpen className="h-8 w-8 text-primary" />,
  news: <Newspaper className="h-8 w-8 text-primary" />,
  bell: <Bell className="h-8 w-8 text-primary" />,
};

export function EmptyState({ 
  icon, 
  title, 
  description, 
  action,
  className 
}: EmptyStateProps) {
  const iconElement = typeof icon === "string" ? defaultIcons[icon] : icon;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-14 px-6 text-center rise-in",
        className
      )}
    >
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 ring-1 ring-primary/10">
        {iconElement || defaultIcons.inbox}
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1.5">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
          {description}
        </p>
      )}
      {action && (
        <Button onClick={action.onClick} className="press mt-6 min-h-[44px] px-6">
          {action.label}
        </Button>
      )}
    </div>
  );
}

// Predefined empty states for common scenarios
export function EmptySearch({ onClear }: { onClear?: () => void }) {
  return (
    <EmptyState
      icon="search"
      title="No results found"
      description="Try adjusting your search or filters to find what you're looking for."
      action={onClear ? { label: "Clear filters", onClick: onClear } : undefined}
    />
  );
}

export function EmptyDirectory({ onClear }: { onClear?: () => void }) {
  return (
    <EmptyState
      icon="users"
      title="No members found"
      description="No members match your search criteria. Try adjusting your filters."
      action={onClear ? { label: "Clear filters", onClick: onClear } : undefined}
    />
  );
}

export function EmptyEvents() {
  return (
    <EmptyState
      icon="calendar"
      title="No events scheduled"
      description="There are no upcoming events at the moment. Check back later!"
    />
  );
}

export function EmptyNews() {
  return (
    <EmptyState
      icon="news"
      title="No news available"
      description="There are no news articles at the moment."
    />
  );
}

export function EmptyPosts() {
  return (
    <EmptyState
      icon="message"
      title="No posts yet"
      description="Be the first to share something with the community!"
    />
  );
}

export function EmptyGallery() {
  return (
    <EmptyState
      icon="image"
      title="No photos yet"
      description="Photos will appear here once they're uploaded."
    />
  );
}

export function EmptyDocuments() {
  return (
    <EmptyState
      icon="file"
      title="No documents"
      description="There are no documents available at the moment."
    />
  );
}

export function EmptyMatrimony() {
  return (
    <EmptyState
      icon="heart"
      title="No profiles found"
      description="No matrimony profiles match your criteria. Try adjusting your filters."
    />
  );
}

export function EmptyNotifications() {
  return (
    <EmptyState
      icon="bell"
      title="All caught up!"
      description="You don't have any notifications at the moment."
    />
  );
}
