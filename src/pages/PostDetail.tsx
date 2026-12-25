import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PostCard } from "@/components/feeds/PostCard";
import { CommentThread } from "@/components/feeds/CommentThread";
import { FeedPostSkeleton, CommentsSkeleton } from "@/components/feeds/PostCardSkeleton";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ReportContentDialog } from "@/components/dialogs/ReportContentDialog";
import { buildShareUrl } from "@/lib/shareLinks";
import { friendlyError } from "@/lib/errors";
import { communityApi, type CommunityPost } from "@/lib/api";

/**
 * Single post view. This is what a shared /posts/:id link resolves to.
 */
export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const postId = id ? Number(id) : NaN;
  const validId = Number.isFinite(postId);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const key = ["community", "post", postId];

  const q = useQuery({
    queryKey: key,
    queryFn: () => communityApi.getById(postId),
    enabled: validId,
    staleTime: 15_000,
  });
  const post = q.data;

  const patch = (updated: CommunityPost) => queryClient.setQueryData(key, updated);

  const notFound = !validId || (q.isError && friendlyError(q.error).kind === "notFound");

  return (
    <AppLayout title="Post" pullToRefresh={validId ? async () => void (await q.refetch()) : undefined}>
      <div className="mx-auto max-w-xl px-3 pb-6 pt-3">
        {notFound ? (
          <EmptyState
            icon={<SearchX className="h-8 w-8 text-primary" />}
            title="Post not available"
            description="It may have been deleted, or the link is incorrect."
            action={{ label: "Go to community", onClick: () => navigate("/feeds") }}
          />
        ) : q.isLoading ? (
          <div className="space-y-5" role="status" aria-label="Loading post">
            <FeedPostSkeleton withMedia />
            <div className="px-1">
              <CommentsSkeleton />
            </div>
          </div>
        ) : q.isError || !post ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : (
          <>
            <PostCard
              variant="detail"
              post={post}
              onLike={(next) => communityApi.toggleLike(post.id, next).then(patch).then(() => undefined)}
              onSave={(next) => communityApi.toggleSave(post.id, next).then(patch).then(() => undefined)}
              onTagClick={(slug) => navigate(`/feeds?tag=${encodeURIComponent(slug)}`)}
              onShare={() => setShareOpen(true)}
              onReport={() => setReportOpen(true)}
              onDelete={async () => {
                await communityApi.remove(post.id);
                void queryClient.invalidateQueries({ queryKey: ["community", "feed"] });
                navigate("/feeds", { replace: true });
              }}
            />
            <div className="mt-3 rounded-2xl border border-border/60 bg-card shadow-card">
              <CommentThread
                postId={post.id}
                variant="page"
                onCountDelta={(d) =>
                  queryClient.setQueryData<CommunityPost>(key, (old) =>
                    old ? { ...old, commentCount: Math.max(0, old.commentCount + d) } : old,
                  )
                }
              />
            </div>
            <Button asChild variant="ghost" className="press mt-3 min-h-[44px] w-full text-muted-foreground">
              <Link to="/feeds">Back to community</Link>
            </Button>
          </>
        )}
      </div>

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title="Check out this post!"
        url={buildShareUrl(`/posts/${postId}`)}
        onCopy={async () => {
          try {
            await communityApi.trackShare(postId);
          } catch (err) {
            console.warn("Could not record share", err);
          }
        }}
      />
      <ReportContentDialog open={reportOpen} onOpenChange={setReportOpen} contentType="post" postId={validId ? postId : null} />
    </AppLayout>
  );
}
