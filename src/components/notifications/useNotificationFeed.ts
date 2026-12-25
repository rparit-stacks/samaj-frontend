import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationApi, type NotificationDto, type Paginated } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useToast } from "@/hooks/use-toast";

const PAGE_SIZE = 30;
const LIST_KEY = ["notifications", "list"] as const;
const COUNT_KEY = ["notifications", "unreadCount"] as const;

type ListData = Paginated<NotificationDto>;

/**
 * The notification inbox. Page 0 lives in the shared ["notifications","list"] cache entry (the realtime
 * socket prepends into it); later pages are appended locally through "Load more".
 */
export function useNotificationFeed() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [extra, setExtra] = useState<NotificationDto[]>([]);
  const [nextPage, setNextPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreEnded, setMoreEnded] = useState(false);

  const listQ = useQuery({
    queryKey: LIST_KEY,
    queryFn: () => notificationApi.getNotifications({ page: 0, size: PAGE_SIZE }),
  });

  const items = useMemo(() => {
    const first = listQ.data?.content ?? [];
    const ids = new Set(first.map((n) => n.id));
    return [...first, ...extra.filter((n) => !ids.has(n.id))];
  }, [listQ.data, extra]);

  const unreadCount = items.filter((n) => !n.read).length;
  const totalPages = listQ.data?.totalPages ?? 1;
  const hasMore = !moreEnded && nextPage < totalPages;

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const res = await notificationApi.getNotifications({ page: nextPage, size: PAGE_SIZE });
      setExtra((prev) => [...prev, ...res.content]);
      setNextPage((p) => p + 1);
      if (res.content.length === 0 || nextPage + 1 >= res.totalPages) setMoreEnded(true);
    } catch (err) {
      toast({ title: "Could not load more", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setLoadingMore(false);
    }
  }, [nextPage, toast]);

  const refresh = useCallback(async () => {
    setExtra([]);
    setNextPage(1);
    setMoreEnded(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: LIST_KEY }),
      queryClient.invalidateQueries({ queryKey: COUNT_KEY }),
    ]);
  }, [queryClient]);

  const patchAll = (fn: (n: NotificationDto) => NotificationDto | null) => {
    queryClient.setQueryData<ListData>(LIST_KEY, (prev) =>
      prev ? { ...prev, content: prev.content.flatMap((n) => fn(n) ?? []) } : prev);
    setExtra((prev) => prev.flatMap((n) => fn(n) ?? []));
  };

  const snapshot = () => ({
    list: queryClient.getQueryData<ListData>(LIST_KEY),
    count: queryClient.getQueryData<{ unread: number }>(COUNT_KEY),
    extra,
  });
  const restore = (s: ReturnType<typeof snapshot> | undefined) => {
    if (!s) return;
    queryClient.setQueryData(LIST_KEY, s.list);
    queryClient.setQueryData(COUNT_KEY, s.count);
    setExtra(s.extra);
  };
  const settle = () => {
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    void queryClient.invalidateQueries({ queryKey: COUNT_KEY });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const s = snapshot();
      patchAll((n) => (n.id === id ? { ...n, read: true } : n));
      queryClient.setQueryData<{ unread: number }>(COUNT_KEY, (p) => (p ? { unread: Math.max(0, p.unread - 1) } : p));
      return s;
    },
    onError: (err, _id, ctx) => {
      restore(ctx);
      toast({ title: "Could not mark as read", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: settle,
  });

  const markAllRead = useMutation({
    mutationFn: notificationApi.markAllRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const s = snapshot();
      patchAll((n) => ({ ...n, read: true }));
      queryClient.setQueryData<{ unread: number }>(COUNT_KEY, () => ({ unread: 0 }));
      return s;
    },
    onSuccess: () => toast({ title: "All caught up", description: "Everything is marked as read." }),
    onError: (err, _v, ctx) => {
      restore(ctx);
      toast({ title: "Could not mark all as read", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: settle,
  });

  const clearAll = useMutation({
    mutationFn: notificationApi.clearAll,
    onSuccess: () => {
      setExtra([]);
      setMoreEnded(true);
      toast({ title: "Notifications cleared" });
    },
    onError: (err) =>
      toast({ title: "Could not clear notifications", description: friendlyErrorText(err), variant: "destructive" }),
    onSettled: settle,
  });

  return { listQ, items, unreadCount, hasMore, loadingMore, loadMore, refresh, markRead, markAllRead, clearAll };
}
