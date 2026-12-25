/**
 * Stale-while-revalidate persistence for the community feed: the first page of the unfiltered feed is kept in
 * localStorage (per user) so the screen can paint instantly on open; the caller always refetches in the background.
 */
import type { CommunityPost } from "@/lib/api";

const KEY_PREFIX = "samaj:communityFeed:v1:";
const MAX_POSTS = 12;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface CachedFeedPage {
  savedAt: number;
  posts: CommunityPost[];
  nextCursor: string | null;
  hasMore: boolean;
  size: number;
}

function keyFor(userId: string) {
  return `${KEY_PREFIX}${userId}`;
}

export function readFeedCache(userId: string | undefined | null): CachedFeedPage | null {
  if (!userId || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFeedPage;
    if (!parsed || !Array.isArray(parsed.posts) || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(keyFor(userId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeFeedCache(
  userId: string | undefined | null,
  page: { content: CommunityPost[]; nextCursor?: string | null; hasMore?: boolean; size: number },
): void {
  if (!userId || typeof localStorage === "undefined") return;
  try {
    const posts = page.content.filter((p) => p.id > 0).slice(0, MAX_POSTS);
    const payload: CachedFeedPage = {
      savedAt: Date.now(),
      posts,
      nextCursor: page.nextCursor ?? null,
      hasMore: !!page.hasMore,
      size: page.size,
    };
    localStorage.setItem(keyFor(userId), JSON.stringify(payload));
  } catch {
    /* storage full or unavailable: the cache is only an optimisation */
  }
}

/** Remove every cached feed (all users). Call on logout. */
export function clearFeedCache(): void {
  if (typeof localStorage === "undefined") return;
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(KEY_PREFIX)) localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

const DRAFT_KEY = "samaj:communityDraft:v1";

export function readDraft(userId: string | undefined | null): string {
  if (!userId) return "";
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return "";
    const d = JSON.parse(raw) as { userId: string; text: string };
    return d.userId === userId ? d.text : "";
  } catch {
    return "";
  }
}

export function writeDraft(userId: string | undefined | null, text: string): void {
  if (!userId) return;
  try {
    if (!text.trim()) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify({ userId, text }));
  } catch {
    /* ignore */
  }
}
