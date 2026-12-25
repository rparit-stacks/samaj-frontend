import { AlertCircle, Loader2, RotateCw, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UploadThumb } from "./UploadThumb";
import { initialsOf } from "./utils";
import type { PendingPost } from "./usePostPublisher";

interface PendingPostCardProps {
  post: PendingPost;
  authorName: string;
  authorAvatar?: string | null;
  onRetry: () => void;
  onDiscard: () => void;
}

/** A post being published: local previews with per-photo progress, then a clear failed state with Retry / Discard. */
export function PendingPostCard({ post, authorName, authorAvatar, onRetry, onDiscard }: PendingPostCardProps) {
  const { draft, status } = post;
  const failed = status === "failed";
  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-card",
        failed ? "border-destructive/40" : "border-border/60",
      )}
      aria-busy={!failed}
    >
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar className="h-10 w-10 shrink-0 ring-1 ring-border/60">
          {authorAvatar && <AvatarImage src={authorAvatar} alt="" />}
          <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initialsOf(authorName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{authorName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground" role="status">
            {failed ? "Not posted" : status === "uploading" ? "Uploading photos…" : "Posting…"}
          </p>
        </div>
        {!failed && <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />}
      </header>

      {draft.content && (
        <p className={cn("whitespace-pre-wrap break-words px-4 pt-3 text-[15px] leading-relaxed", !failed && "opacity-80")}>
          {draft.content}
        </p>
      )}
      {draft.tags.length > 0 && (
        <p className="flex flex-wrap gap-x-2 gap-y-1 px-4 pt-2 text-sm font-medium text-primary">
          {draft.tags.map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </p>
      )}

      {draft.tasks.length > 0 && (
        <div className={cn("grid gap-1.5 px-4 pt-3", draft.tasks.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
          {draft.tasks.map((t, i) => (
            <UploadThumb
              key={t.id}
              task={t}
              index={i}
              className={draft.tasks.length === 1 ? "aspect-[5/4]" : "aspect-square"}
            />
          ))}
        </div>
      )}

      {failed ? (
        <div className="mt-3 flex flex-col gap-3 border-t border-destructive/20 bg-destructive/5 px-4 py-3">
          <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{post.error || "Could not post. Your text and photos are safe."}</span>
          </p>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="press min-h-[44px] flex-1" onClick={onDiscard}>
              <Trash2 className="mr-2 h-4 w-4" aria-hidden /> Discard
            </Button>
            <Button type="button" className="press min-h-[44px] flex-1" onClick={onRetry}>
              <RotateCw className="mr-2 h-4 w-4" aria-hidden /> Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="h-4" />
      )}
    </article>
  );
}
