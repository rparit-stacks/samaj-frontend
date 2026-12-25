import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ArrowUp, Image as ImageIcon, Loader2, MessageSquare } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CreatePostDialog } from "@/components/dialogs/CreatePostDialog";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { ReportContentDialog } from "@/components/dialogs/ReportContentDialog";
import { PostCard } from "@/components/feeds/PostCard";
import { PendingPostCard } from "@/components/feeds/PendingPostCard";
import { usePostPublisher } from "@/components/feeds/usePostPublisher";
import { FeedSkeleton } from "@/components/feeds/PostCardSkeleton";
import { initialsOf } from "@/components/feeds/utils";
import { useAuth } from "@/context/AuthContext";
import {
  communityApi,
  userApi,
  type CommunityFeedPage,
  type CommunityPost,
  type CommunityTagWithCount,
  type UserProfile,
} from "@/lib/api";
import { readFeedCache, writeFeedCache } from "@/lib/communityFeedCache";
import { buildShareUrl } from "@/lib/shareLinks";
import { cn } from "@/lib/utils";

/** Cursor string for keyset pages, or a page number when talking to an older server. */
type FeedParam = string | number;
type FeedData = InfiniteData<CommunityFeedPage, FeedParam>;
const PAGE_SIZE = 8;

const chipBase =
  "press relative inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors " +
  "after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function Feeds() {
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTag = searchParams.get("tag");

  const queryClient = useQueryClient();
  const { user } = useAuth();
  const feedKey = ["community", "feed", selectedTag] as const;

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: !!user,
    staleTime: 5 * 60_000,
  });
  const meName = profile?.fullName || (user?.metadata?.name as string) || user?.email?.split("@")[0] || "You";

  const [painted, setPainted] = useState(false);
  const tagsQ = useQuery<CommunityTagWithCount[]>({
    queryKey: ["community", "tags"],
    queryFn: () => communityApi.getTopTags(15),
    staleTime: 60_000,
    // Not needed for first paint: wait until the posts are on screen.
    enabled: painted,
  });
  const topTags = tagsQ.data ?? [];

  // Stale-while-revalidate: paint the saved first page instantly (unfiltered feed only), then refetch.
  const cached = useMemo(() => (selectedTag ? null : readFeedCache(user?.id)), [selectedTag, user?.id]);
  const initialFeed = useMemo<FeedData | undefined>(
    () =>
      cached && cached.posts.length > 0
        ? {
            pages: [
              {
                content: cached.posts,
                totalElements: -1,
                totalPages: -1,
                number: 0,
                size: cached.size,
                nextCursor: cached.nextCursor,
                hasMore: cached.hasMore,
              },
            ],
            pageParams: [""],
          }
        : undefined,
    [cached],
  );

  const feed = useInfiniteQuery<CommunityFeedPage, Error, FeedData, readonly unknown[], FeedParam>({
    queryKey: feedKey,
    initialPageParam: "",
    queryFn: async ({ pageParam }) => {
      const page =
        typeof pageParam === "number"
          ? await communityApi.list({ page: pageParam, size: PAGE_SIZE, tag: selectedTag || undefined })
          : await communityApi.list({ size: PAGE_SIZE, cursor: pageParam, tag: selectedTag || undefined });
      if (pageParam === "" && !selectedTag) writeFeedCache(user?.id, page);
      return page;
    },
    getNextPageParam: (last) => {
      if ("hasMore" in last && last.hasMore !== undefined) return last.hasMore && last.nextCursor ? last.nextCursor : undefined;
      // Older server without cursor support: classic page numbers.
      return last.number + 1 < last.totalPages ? last.number + 1 : undefined;
    },
    initialData: initialFeed,
    initialDataUpdatedAt: cached?.savedAt,
    staleTime: 20_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });
  const posts = useMemo(() => feed.data?.pages.flatMap((p) => p.content) ?? [], [feed.data]);
  useEffect(() => {
    if (!painted && (feed.isSuccess || feed.isError)) setPainted(true);
  }, [painted, feed.isSuccess, feed.isError]);

  const patchPost = useCallback(
    (updated: CommunityPost) =>
      queryClient.setQueriesData<FeedData>({ queryKey: ["community", "feed"] }, (old) =>
        old
          ? { ...old, pages: old.pages.map((pg) => ({ ...pg, content: pg.content.map((p) => (p.id === updated.id ? updated : p)) })) }
          : old,
      ),
    [queryClient],
  );
  const removePost = useCallback(
    (id: number) =>
      queryClient.setQueriesData<FeedData>({ queryKey: ["community", "feed"] }, (old) =>
        old ? { ...old, pages: old.pages.map((pg) => ({ ...pg, content: pg.content.filter((p) => p.id !== id) })) } : old,
      ),
    [queryClient],
  );

  // Publishing: the pending post shows at the top at once; the server version replaces it when ready.
  const onPublished = useCallback(
    (post: CommunityPost) => {
      for (const [key] of queryClient.getQueriesData<FeedData>({ queryKey: ["community", "feed"] })) {
        const tag = key[2] as string | null | undefined;
        if (tag && !post.tags.some((t) => t.slug === tag)) continue;
        queryClient.setQueryData<FeedData>(key, (old) => {
          if (!old || old.pages.length === 0) return old;
          if (old.pages.some((pg) => pg.content.some((p) => p.id === post.id))) return old;
          return { ...old, pages: old.pages.map((pg, i) => (i === 0 ? { ...pg, content: [post, ...pg.content] } : pg)) };
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["community", "tags"] });
      queryClient.setQueryData(["community", "post", post.id], post);
    },
    [queryClient],
  );
  const publisher = usePostPublisher(onPublished);

  // "New posts" pill: a light background poll for posts newer than the top of the loaded feed.
  const topId = useMemo(() => posts.reduce((m, p) => (p.id > m ? p.id : m), 0), [posts]);
  const latestQ = useQuery({
    queryKey: ["community", "latest", selectedTag],
    queryFn: () => communityApi.list({ size: 5, cursor: "", tag: selectedTag || undefined }),
    enabled: !!user && feed.isSuccess && !feed.isFetching && posts.length > 0 && topId > 0,
    refetchInterval: 45_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
    gcTime: 60_000,
  });
  const newCount = latestQ.data ? latestQ.data.content.filter((p) => p.id > topId).length : 0;
  const showNewPill = newCount > 0 && !feed.isFetching;

  const scrollTopRef = useRef<HTMLDivElement>(null);
  const showNewPosts = async () => {
    scrollTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    await feed.refetch();
    void latestQ.refetch();
  };

  // Infinite scroll: fetch the next page well before the sentinel reaches the viewport.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage || isFetchNextPageError || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, posts.length]);

  const selectTag = (slug: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set("tag", slug);
    else next.delete("tag");
    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0 });
  };
  const openCreate = () => setCreatePostOpen(true);

  return (
    <AppLayout
      title="Community"
      pullToRefresh={async () => {
        await Promise.all([feed.refetch(), tagsQ.refetch()]);
      }}
    >
      <div className="mx-auto max-w-xl space-y-3 px-3 pb-6 pt-3">
        <div ref={scrollTopRef} aria-hidden className="-mt-3 h-0 scroll-mt-16" />
        {/* Composer */}
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card">
          <Avatar className="h-10 w-10 shrink-0">
            {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
            <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">
              {initialsOf(meName, "U")}
            </AvatarFallback>
          </Avatar>
          <button
            type="button"
            onClick={openCreate}
            className="press flex min-h-[44px] min-w-0 flex-1 items-center rounded-full border border-border bg-muted/40 px-4 text-left text-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">Share something with the community</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            aria-label="Add photos to a new post"
            className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary/20 text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ImageIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Filter chips */}
        {(topTags.length > 0 || selectedTag) && (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 scrollbar-hide" role="group" aria-label="Filter posts by topic">
            <button
              type="button"
              onClick={() => selectTag(null)}
              aria-pressed={selectedTag == null}
              className={cn(chipBase, selectedTag == null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground")}
            >
              All posts
            </button>
            {selectedTag && !topTags.some((t) => t.slug === selectedTag) && (
              <button
                type="button"
                onClick={() => selectTag(null)}
                aria-pressed
                aria-label={`Clear topic filter ${selectedTag}`}
                className={cn(chipBase, "border-primary bg-primary text-primary-foreground")}
              >
                #{selectedTag}
              </button>
            )}
            {topTags.slice(0, 12).map((tag) => {
              const active = selectedTag === tag.slug;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => selectTag(active ? null : tag.slug)}
                  aria-pressed={active}
                  className={cn(chipBase, active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground")}
                >
                  #{tag.name}
                </button>
              );
            })}
          </div>
        )}

        {showNewPill && (
          <div className="sticky top-16 z-20 flex justify-center">
            <button
              type="button"
              onClick={() => void showNewPosts()}
              className="press inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowUp className="h-4 w-4" aria-hidden />
              New posts
            </button>
          </div>
        )}

        {publisher.pending.length > 0 && (
          <div className="space-y-3" aria-label="Posts being published">
            {publisher.pending.map((p) => (
              <PendingPostCard
                key={p.tempId}
                post={p}
                authorName={meName}
                authorAvatar={profile?.avatarUrl}
                onRetry={() => publisher.retry(p.tempId)}
                onDiscard={() => publisher.discard(p.tempId)}
              />
            ))}
          </div>
        )}

        {/* States */}
        {feed.isLoading ? (
          <FeedSkeleton count={3} />
        ) : feed.isError && posts.length === 0 ? (
          <ErrorState error={feed.error} onRetry={() => feed.refetch()} retrying={feed.isRefetching} />
        ) : posts.length === 0 && publisher.pending.length > 0 ? null : posts.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-8 w-8 text-primary" />}
            title={selectedTag ? "No posts in this topic yet" : "No posts yet"}
            description={
              selectedTag
                ? "Be the first to share something on this topic, or view all posts."
                : "Be the first to share an update, a photo or a thought with the community."
            }
            action={{ label: "Create a post", onClick: openCreate }}
          />
        ) : (
          <>
            {feed.isError && !feed.isFetchNextPageError && (
              <ErrorState compact error={feed.error} onRetry={() => feed.refetch()} retrying={feed.isRefetching} />
            )}
            <div className="space-y-3">
              {posts.map((post, i) => (
                <div key={post.id} id={`post-${post.id}`} className={cn(i < 4 && "rise-in")} style={{ "--i": i } as React.CSSProperties}>
                  <PostCard
                    post={post}
                    onLike={(next) => communityApi.toggleLike(post.id, next).then(patchPost).then(() => undefined)}
                    onSave={(next) => communityApi.toggleSave(post.id, next).then(patchPost).then(() => undefined)}
                    onTagClick={selectTag}
                    onShare={() => {
                      setSelectedPostId(post.id);
                      setShareOpen(true);
                    }}
                    onReport={() => {
                      setSelectedPostId(post.id);
                      setReportOpen(true);
                    }}
                    onDelete={() => communityApi.remove(post.id).then(() => {
                      removePost(post.id);
                    })}
                  />
                </div>
              ))}
            </div>

            <div ref={sentinelRef} className="py-4 text-center" aria-live="polite">
              {isFetchingNextPage ? (
                <span className="inline-flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading more posts
                </span>
              ) : isFetchNextPageError ? (
                <ErrorState compact error={feed.error} onRetry={() => fetchNextPage()} retrying={isFetchingNextPage} />
              ) : hasNextPage ? (
                <Button variant="outline" className="press min-h-[44px] rounded-full px-6" onClick={() => fetchNextPage()}>
                  Load more
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">You are all caught up.</p>
              )}
            </div>
          </>
        )}
      </div>

      <CreatePostDialog open={createPostOpen} onOpenChange={setCreatePostOpen} onSubmit={publisher.submit} />
      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title="Check out this post!"
        url={buildShareUrl(`/posts/${selectedPostId ?? ""}`)}
        onCopy={async () => {
          if (selectedPostId != null) {
            try {
              await communityApi.trackShare(selectedPostId);
            } catch (err) {
              console.warn("Could not record share", err);
            }
          }
        }}
      />
      <ReportContentDialog open={reportOpen} onOpenChange={setReportOpen} contentType="post" postId={selectedPostId} />
    </AppLayout>
  );
}
