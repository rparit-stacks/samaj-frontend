import { useEffect, useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Loader2, Send, Trash2, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { communityApi, userApi, type CommunityComment, type Paginated, type UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { CommentsSkeleton } from "./PostCardSkeleton";
import { initialsOf, timeAgo } from "./utils";

type CommentPages = InfiniteData<Paginated<CommunityComment>, number>;
const PAGE_SIZE = 20;

interface CommentThreadProps {
  postId: number;
  /** "inline" lives inside a feed card; "page" is the post detail thread with a sticky input bar. */
  variant: "inline" | "page";
  autoFocus?: boolean;
  /** Tells the parent card how the visible comment count changed (+1 optimistic, -1 rollback). */
  onCountDelta?: (delta: number) => void;
}

export function CommentThread({ postId, variant, autoFocus, onCountDelta }: CommentThreadProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const key = ["post-comments", postId] as const;

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: !!user,
    staleTime: 5 * 60_000,
  });
  const myName = profile?.fullName || (user?.metadata?.name as string) || user?.email?.split("@")[0] || "You";

  const q = useInfiniteQuery({
    queryKey: key,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.listComments(postId, { page: pageParam, size: PAGE_SIZE }),
    getNextPageParam: (last) => (last.number + 1 < last.totalPages ? last.number + 1 : undefined),
  });
  const comments = q.data?.pages.flatMap((p) => p.content) ?? [];

  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [autoFocus]);

  const add = useMutation({
    mutationFn: (content: string) => communityApi.addComment(postId, { content }),
    onMutate: async (content) => {
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<CommentPages>(key);
      const temp: CommunityComment = {
        id: -Date.now(),
        postId,
        authorUserId: user?.id ?? "",
        content,
        createdAt: new Date().toISOString(),
        authorName: myName,
        authorAvatarUrl: profile?.avatarUrl ?? null,
      };
      if (prev && prev.pages.length > 0) {
        const pages = prev.pages.map((p, i) =>
          i === prev.pages.length - 1 ? { ...p, content: [...p.content, temp] } : p,
        );
        queryClient.setQueryData<CommentPages>(key, { ...prev, pages });
      }
      setText("");
      onCountDelta?.(1);
      return { prev, content };
    },
    onError: (err, _content, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev);
      setText((t) => t || ctx?.content || "");
      onCountDelta?.(-1);
      toast({ title: "Could not post comment", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const del = useMutation({
    mutationFn: (commentId: number) => communityApi.deleteComment(postId, commentId),
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<CommentPages>(key);
      if (prev) {
        queryClient.setQueryData<CommentPages>(key, {
          ...prev,
          pages: prev.pages.map((p) => ({ ...p, content: p.content.filter((c) => c.id !== commentId) })),
        });
      }
      onCountDelta?.(-1);
      return { prev };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev);
      onCountDelta?.(1);
      toast({ title: "Could not delete comment", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const askDelete = async (commentId: number) => {
    const ok = await confirm({
      title: "Delete this comment?",
      description: "This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) del.mutate(commentId);
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const content = text.trim();
    if (!content || add.isPending) return;
    add.mutate(content);
  };

  const inputBar = (
    <form
      onSubmit={submit}
      className={cn(
        "flex items-center gap-2",
        variant === "page" &&
          "sticky bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-20 border-t border-border/60 bg-background/95 px-3 py-2 backdrop-blur md:bottom-0 md:pb-3",
        variant === "inline" && "pt-1",
      )}
    >
      <Avatar className="h-9 w-9 shrink-0">
        {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
        <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
          {initialsOf(myName, "U")}
        </AvatarFallback>
      </Avatar>
      <Input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a comment"
        aria-label="Write a comment"
        enterKeyHint="send"
        autoComplete="off"
        className="min-w-0 flex-1 rounded-full"
      />
      <Button
        type="submit"
        size="icon"
        className="press h-11 w-11 shrink-0 rounded-full"
        disabled={!text.trim() || add.isPending}
        aria-label="Post comment"
      >
        {add.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
      </Button>
    </form>
  );

  return (
    <div className={cn(variant === "inline" && "border-t border-border/50 px-4 py-3")}>
      <div className={cn(variant === "page" && "px-4 py-4")}>
        {variant === "page" && <h2 className="mb-4 text-base font-semibold">Comments</h2>}
        {q.isLoading ? (
          <CommentsSkeleton />
        ) : q.isError ? (
          <ErrorState compact error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
        ) : comments.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
        ) : (
          <ul className="space-y-4" aria-live="polite">
            {comments.map((c) => {
              const mine = !!user?.id && c.authorUserId === user.id;
              const pending = c.id < 0;
              return (
                <li key={c.id} className={cn("flex gap-3", pending && "opacity-60")}>
                  <Avatar className="h-8 w-8 shrink-0">
                    {(mine ? profile?.avatarUrl : c.authorAvatarUrl) && (
                      <AvatarImage src={(mine ? profile?.avatarUrl : c.authorAvatarUrl) ?? undefined} alt="" />
                    )}
                    <AvatarFallback className="bg-muted text-[11px] font-semibold text-muted-foreground">
                      {mine || c.authorName ? initialsOf(mine ? myName : c.authorName, "U") : <User className="h-4 w-4" aria-hidden />}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-muted/60 py-2 pl-3 pr-2">
                    <div className="flex min-h-[28px] items-center gap-2">
                      <div className="flex min-w-0 flex-1 items-baseline gap-2">
                        <span className="truncate text-sm font-semibold">
                          {c.authorName || (mine ? myName : "Member")}
                        </span>
                        {mine && (
                          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">You</span>
                        )}
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {pending ? "Sending…" : timeAgo(c.createdAt)}
                        </span>
                      </div>
                      {mine && !pending && (
                        <button
                          type="button"
                          onClick={() => void askDelete(c.id)}
                          aria-label="Delete your comment"
                          className="press -my-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Trash2 className="h-5 w-5" aria-hidden />
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words pr-1 text-sm leading-relaxed text-foreground">
                      {c.content}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {q.hasNextPage && (
          <Button
            type="button"
            variant="ghost"
            className="press mt-3 min-h-[44px] w-full text-primary"
            onClick={() => q.fetchNextPage()}
            disabled={q.isFetchingNextPage}
          >
            {q.isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Load more comments
          </Button>
        )}
      </div>
      {inputBar}
      {confirmDialog}
    </div>
  );
}
