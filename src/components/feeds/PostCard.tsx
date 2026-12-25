import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Flag,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Share2,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ImageLightbox } from "@/components/ImageLightbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { communityApi, userApi, type CommunityPost, type UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { CommentThread } from "./CommentThread";
import { PostMedia } from "./PostMedia";
import { initialsOf, timeAgo } from "./utils";

interface PostCardProps {
  post: CommunityPost;
  /** `next` is the desired state, so the request is idempotent (safe on double taps). */
  onLike: (next: boolean) => Promise<void>;
  onSave: (next: boolean) => Promise<void>;
  onShare: () => void;
  onReport: () => void;
  /** Provide to show "Delete" for the author's own posts. */
  onDelete?: () => Promise<void>;
  /** "detail" shows the full text and the full comment thread. */
  variant?: "feed" | "detail";
  /** Tapping a #hashtag; the feed uses it to filter by that tag. */
  onTagClick?: (slug: string) => void;
}

const COLLAPSE_CHARS = 260;
const COLLAPSE_LINES = 6;

const actionBtn =
  "press relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function PostCard({ post, onLike, onSave, onShare, onReport, onDelete, variant = "feed", onTagClick }: PostCardProps) {
  const detail = variant === "detail";
  const queryClient = useQueryClient();
  const detailKey = ["community", "post", post.id] as const;
  /** Warm the detail screen: prefetch on touch/hover and seed it with what the feed already has. */
  const prefetchDetail = () => {
    if (post.id <= 0) return;
    if (!queryClient.getQueryData(detailKey)) queryClient.setQueryData(detailKey, post, { updatedAt: 0 });
    void queryClient.prefetchQuery({ queryKey: detailKey, queryFn: () => communityApi.getById(post.id), staleTime: 15_000 });
  };
  const { toast } = useToast();
  const { user } = useAuth();
  const { confirm, confirmDialog } = useConfirm();

  const [liked, setLiked] = useState(post.likedByCurrentUser);
  const [likes, setLikes] = useState(post.likeCount);
  const [saved, setSaved] = useState(post.savedByCurrentUser);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [showComments, setShowComments] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [burst, setBurst] = useState(false);
  const likePending = useRef(false);
  const savePending = useRef(false);

  useEffect(() => {
    setLiked(post.likedByCurrentUser);
    setLikes(post.likeCount);
    setSaved(post.savedByCurrentUser);
    setCommentCount(post.commentCount);
  }, [post.likedByCurrentUser, post.likeCount, post.savedByCurrentUser, post.commentCount]);

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: !!user,
    staleTime: 5 * 60_000,
  });

  const isMine = !!user?.id && post.authorUserId === user.id;
  const myName = profile?.fullName || (user?.metadata?.name as string) || user?.email?.split("@")[0] || "You";
  const authorName = isMine ? myName : post.authorDisplayName || "Member";
  const authorAvatar = isMine ? profile?.avatarUrl ?? undefined : post.authorPhotoUrl ?? undefined;
  const authorPath = isMine ? "/profile" : post.authorUserId ? `/user/${post.authorUserId}` : undefined;

  const text = post.content?.trim() ?? "";
  const collapsible = !detail && (text.length > COLLAPSE_CHARS || text.split("\n").length > COLLAPSE_LINES);
  const images = (post.media ?? []).filter((m) => m.type === "IMAGE");

  const handleLike = () => {
    if (likePending.current) return;
    likePending.current = true;
    const prev = liked;
    const prevLikes = likes;
    setLiked(!prev);
    setLikes(prev ? Math.max(0, prevLikes - 1) : prevLikes + 1);
    if (!prev) {
      setBurst(true);
      setTimeout(() => setBurst(false), 350);
    }
    onLike(!prev)
      .catch((err: unknown) => {
        setLiked(prev);
        setLikes(prevLikes);
        toast({ title: "Could not update like", description: friendlyErrorText(err), variant: "destructive" });
      })
      .finally(() => {
        likePending.current = false;
      });
  };

  const handleSave = () => {
    if (savePending.current) return;
    savePending.current = true;
    const prev = saved;
    setSaved(!prev);
    toast({ title: prev ? "Removed from saved" : "Saved to your bookmarks" });
    onSave(!prev)
      .catch((err: unknown) => {
        setSaved(prev);
        toast({ title: "Could not update saved posts", description: friendlyErrorText(err), variant: "destructive" });
      })
      .finally(() => {
        savePending.current = false;
      });
  };

  const handleDelete = async () => {
    if (!onDelete || deleting) return;
    const ok = await confirm({
      title: "Delete this post?",
      description: "This removes the post and its comments for everyone. This cannot be undone.",
      confirmLabel: "Delete post",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await onDelete();
      toast({ title: "Post deleted" });
    } catch (err) {
      setDeleting(false);
      toast({ title: "Could not delete post", description: friendlyErrorText(err), variant: "destructive" });
    }
  };

  const avatar = (
    <Avatar className="h-10 w-10 shrink-0 ring-1 ring-border/60">
      {authorAvatar && <AvatarImage src={authorAvatar} alt="" />}
      <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
        {initialsOf(authorName)}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card transition-opacity",
        deleting && "pointer-events-none opacity-50",
      )}
      aria-busy={deleting}
    >
      {/* Author row */}
      <header className="flex items-center gap-3 px-4 pt-4">
        {authorPath ? (
          <Link to={authorPath} aria-label={`View ${authorName}'s profile`} className="press shrink-0 rounded-full">
            {avatar}
          </Link>
        ) : (
          avatar
        )}
        <div className="min-w-0 flex-1">
          {authorPath ? (
            <Link to={authorPath} className="block truncate text-[15px] font-semibold leading-tight">
              {authorName}
            </Link>
          ) : (
            <p className="truncate text-[15px] font-semibold leading-tight">{authorName}</p>
          )}
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            {post.createdAt && (
              <Link
                to={`/posts/${post.id}`}
                onPointerDown={prefetchDetail}
                onFocus={prefetchDetail}
                className="relative shrink-0 after:absolute after:-inset-y-3 after:-inset-x-1 after:content-[''] hover:underline"
              >
                <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
              </Link>
            )}
            {post.location && (
              <>
                <span aria-hidden>·</span>
                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{post.location}</span>
              </>
            )}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Post options"
              className="press -mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {deleting ? <Loader2 className="h-5 w-5 animate-spin" /> : <MoreHorizontal className="h-5 w-5" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[11rem] rounded-xl">
            <DropdownMenuItem className="min-h-[44px] rounded-lg" onClick={handleSave}>
              <Bookmark className={cn("mr-2 h-4 w-4", saved && "fill-current text-primary")} />
              {saved ? "Remove from saved" : "Save post"}
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-[44px] rounded-lg" onClick={onShare}>
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isMine && onDelete ? (
              <DropdownMenuItem
                className="min-h-[44px] rounded-lg text-destructive focus:text-destructive"
                onClick={() => void handleDelete()}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete post
              </DropdownMenuItem>
            ) : (
              !isMine && (
                <DropdownMenuItem
                  className="min-h-[44px] rounded-lg text-destructive focus:text-destructive"
                  onClick={onReport}
                >
                  <Flag className="mr-2 h-4 w-4" />
                  Report
                </DropdownMenuItem>
              )
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Body */}
      {(text || post.emojiCodes.length > 0 || post.tags.length > 0) && (
        <div className="px-4 pt-3">
          {text && (
            <>
              <p
                className={cn(
                  "whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground",
                  collapsible && !expanded && "line-clamp-5",
                )}
              >
                {text}
              </p>
              {collapsible && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  aria-expanded={expanded}
                  className="-mb-1 mt-0.5 inline-flex min-h-[44px] items-center text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {expanded ? "Show less" : "more"}
                </button>
              )}
            </>
          )}
          {post.emojiCodes.length > 0 && <p className="mt-1 text-2xl leading-tight">{post.emojiCodes.join(" ")}</p>}
          {post.tags.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-sm font-medium text-primary">
              {post.tags.map((t) =>
                onTagClick ? (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onTagClick(t.slug)}
                    aria-label={`Show posts tagged ${t.name}`}
                    className="press relative rounded-sm after:absolute after:-inset-y-3 after:-inset-x-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    #{t.name}
                  </button>
                ) : (
                  <span key={t.id}>#{t.name}</span>
                ),
              )}
            </p>
          )}
        </div>
      )}

      {post.media?.length > 0 && (
        <PostMedia
          media={post.media}
          onOpenImage={(i) => {
            setLightboxIndex(i);
            setLightboxOpen(true);
          }}
        />
      )}
      <ImageLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        images={images.map((m, i) => ({ url: m.url, alt: `Photo ${i + 1} by ${authorName}` }))}
        startIndex={lightboxIndex}
      />

      {/* Actions */}
      <div className="mt-3 flex items-center gap-1 border-t border-border/50 px-2 py-1">
        <button
          type="button"
          onClick={handleLike}
          aria-pressed={liked}
          aria-label={liked ? "Unlike" : "Like"}
          className={cn(actionBtn, liked ? "text-destructive" : "text-muted-foreground active:bg-muted")}
        >
          <Heart
            className={cn("h-[22px] w-[22px] transition-transform duration-200", liked && "fill-current", burst && "scale-125")}
          />
          {likes > 0 && <span className="tabular-nums">{likes.toLocaleString()}</span>}
        </button>
        {detail ? (
          <span className={cn(actionBtn, "pointer-events-none text-muted-foreground")} aria-label={`${commentCount} comments`}>
            <MessageCircle className="h-[22px] w-[22px]" />
            {commentCount > 0 && <span className="tabular-nums">{commentCount.toLocaleString()}</span>}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            aria-expanded={showComments}
            aria-label={showComments ? "Hide comments" : "Show comments"}
            className={cn(actionBtn, showComments ? "bg-primary/10 text-primary" : "text-muted-foreground active:bg-muted")}
          >
            <MessageCircle className={cn("h-[22px] w-[22px]", showComments && "fill-current")} />
            {commentCount > 0 && <span className="tabular-nums">{commentCount.toLocaleString()}</span>}
          </button>
        )}
        <button type="button" onClick={onShare} aria-label="Share" className={cn(actionBtn, "text-muted-foreground active:bg-muted")}>
          <Share2 className="h-[22px] w-[22px]" />
        </button>
        <button
          type="button"
          onClick={handleSave}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved" : "Save post"}
          className={cn(actionBtn, "ml-auto", saved ? "text-primary" : "text-muted-foreground active:bg-muted")}
        >
          <Bookmark className={cn("h-[22px] w-[22px]", saved && "fill-current")} />
        </button>
      </div>

      {!detail && showComments && (
        <CommentThread postId={post.id} variant="inline" autoFocus onCountDelta={(d) => setCommentCount((c) => Math.max(0, c + d))} />
      )}
      {confirmDialog}
    </article>
  );
}
