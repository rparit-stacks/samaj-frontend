import { useCallback, useRef, useState } from "react";
import { communityApi, type CommunityPost } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import type { UploadTask } from "@/lib/uploadQueue";

export interface PostDraft {
  content: string;
  location?: string;
  tags: string[];
  tasks: UploadTask[];
}

export type PendingStatus = "uploading" | "posting" | "failed";

export interface PendingPost {
  tempId: string;
  draft: PostDraft;
  status: PendingStatus;
  error?: string;
  createdAt: string;
}

/**
 * Optimistic publishing: submit() returns immediately and the pending post is shown at the top of the feed.
 * Remaining uploads finish in the background, then the post is created; on failure the draft (text, photos, tags)
 * is kept so the user can retry or discard. Never loses typed content.
 */
export function usePostPublisher(onPublished: (post: CommunityPost, tempId: string) => void) {
  const [pending, setPending] = useState<PendingPost[]>([]);
  const inFlight = useRef(new Set<string>());
  const seq = useRef(0);

  const patch = useCallback((tempId: string, p: Partial<PendingPost>) => {
    setPending((list) => list.map((x) => (x.tempId === tempId ? { ...x, ...p } : x)));
  }, []);

  const run = useCallback(
    async (post: PendingPost) => {
      if (inFlight.current.has(post.tempId)) return;
      inFlight.current.add(post.tempId);
      const { draft, tempId } = post;
      try {
        patch(tempId, { status: "uploading", error: undefined });
        draft.tasks.forEach((t) => {
          if (t.status === "error" || t.status === "cancelled") t.retry();
        });
        const urls = await Promise.all(draft.tasks.map((t) => t.waitForUrl()));
        patch(tempId, { status: "posting" });
        const created = await communityApi.create({
          content: draft.content,
          location: draft.location || undefined,
          tags: draft.tags.length ? draft.tags : undefined,
          media: draft.tasks.map((t, i) => ({ url: urls[i], type: t.isVideo ? "VIDEO" : "IMAGE", sortOrder: i })),
        });
        setPending((list) => list.filter((x) => x.tempId !== tempId));
        onPublished(created, tempId);
        // Give the feed a moment to swap in the server images before freeing the local previews.
        setTimeout(() => draft.tasks.forEach((t) => t.releasePreview()), 4000);
      } catch (err) {
        patch(tempId, { status: "failed", error: friendlyErrorText(err) });
      } finally {
        inFlight.current.delete(tempId);
      }
    },
    [onPublished, patch],
  );

  const submit = useCallback(
    (draft: PostDraft) => {
      const post: PendingPost = {
        tempId: `pending-${Date.now()}-${seq.current++}`,
        draft,
        status: draft.tasks.length ? "uploading" : "posting",
        createdAt: new Date().toISOString(),
      };
      setPending((list) => [post, ...list]);
      void run(post);
    },
    [run],
  );

  const retry = useCallback(
    (tempId: string) => {
      const post = pending.find((p) => p.tempId === tempId);
      if (post) void run(post);
    },
    [pending, run],
  );

  const discard = useCallback((tempId: string) => {
    setPending((list) => {
      const post = list.find((p) => p.tempId === tempId);
      post?.draft.tasks.forEach((t) => {
        t.cancel();
        t.releasePreview();
      });
      return list.filter((p) => p.tempId !== tempId);
    });
  }, []);

  return { pending, submit, retry, discard };
}
