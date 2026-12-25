import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import type { NotificationDto } from "@/lib/api";
import { useNotificationFeed } from "@/components/notifications/useNotificationFeed";
import { FilterChips, GroupHeading, NotificationRow, NotificationsSkeleton } from "@/components/notifications/NotificationParts";
import { NotificationPreferencesPanel } from "@/components/notifications/NotificationPreferencesPanel";
import { groupNotifications, matchesFilter, type FilterKey } from "@/components/notifications/notificationUtils";

export default function Notifications() {
  const navigate = useNavigate();
  const { confirm, confirmDialog } = useConfirm();
  const [view, setView] = useState<"inbox" | "preferences">("inbox");
  const [filter, setFilter] = useState<FilterKey>("all");
  const feed = useNotificationFeed();
  const { listQ, items, unreadCount } = feed;

  const visible = useMemo(() => items.filter((n) => matchesFilter(n, filter)), [items, filter]);
  const groups = useMemo(() => groupNotifications(visible), [visible]);

  const open = (n: NotificationDto) => {
    if (!n.read) feed.markRead.mutate(n.id);
    const link = n.link?.trim();
    if (!link) return;
    if (link.startsWith("/")) {
      navigate(link);
      return;
    }
    try {
      const url = new URL(link);
      if (url.origin === window.location.origin) navigate(`${url.pathname}${url.search}${url.hash}`);
      else window.location.assign(link);
    } catch {
      /* Not a usable link: the notification is still marked as read. */
    }
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: "Clear all notifications?",
      description: "Every notification will be permanently removed.",
      confirmLabel: "Clear all",
      destructive: true,
    });
    if (ok) feed.clearAll.mutate();
  };

  const headerActions =
    items.length > 0 ? (
      <Button
        type="button" variant="ghost" size="icon" className="press tap-target h-11 w-11"
        aria-label="Clear all notifications" onClick={clearAll} disabled={feed.clearAll.isPending}
      >
        {feed.clearAll.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
      </Button>
    ) : undefined;

  const emptyForFilter = filter === "all" ? null : filter === "unread" ? "No unread notifications" : "Nothing in this category yet";

  return (
    <AppLayout title="Notifications" pullToRefresh={view === "inbox" ? feed.refresh : undefined} headerActions={headerActions}>
      <div className="mx-auto max-w-2xl space-y-4 px-4 pb-6 pt-4 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold md:text-2xl">Notifications</h1>
            <p className="text-sm text-muted-foreground" role="status">
              {view === "preferences" ? "Choose what you get notified about" : unreadCount > 0 ? `${unreadCount} unread` : "Stay updated with community activity"}
            </p>
          </div>
          {view === "inbox" && unreadCount > 0 && (
            <Button
              type="button" variant="outline" className="press min-h-11 shrink-0 rounded-xl"
              onClick={() => feed.markAllRead.mutate()} disabled={feed.markAllRead.isPending}
            >
              {feed.markAllRead.isPending
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <CheckCheck className="mr-2 h-4 w-4" />}
              Mark all as read
            </Button>
          )}
        </div>

        <div role="tablist" aria-label="Notifications view" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {([["inbox", "Inbox"], ["preferences", "Preferences"]] as const).map(([v, label]) => (
            <button
              key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={cn(
                "press tap-target min-h-11 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                view === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {view === "preferences" ? (
          <NotificationPreferencesPanel />
        ) : listQ.isLoading ? (
          <NotificationsSkeleton />
        ) : listQ.isError ? (
          <ErrorState error={listQ.error} onRetry={() => listQ.refetch()} retrying={listQ.isRefetching} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-8 w-8 text-primary" />}
            title="You're all caught up"
            description="New community activity will show up here as it happens."
          />
        ) : (
          <>
            <FilterChips value={filter} onChange={setFilter} unreadCount={unreadCount} />
            {groups.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-8 w-8 text-primary" />}
                title={emptyForFilter ?? "You're all caught up"}
                description={filter === "unread" ? "You're all caught up." : undefined}
                action={filter !== "all" ? { label: "Show all", onClick: () => setFilter("all") } : undefined}
              />
            ) : (
              <div className="space-y-2">
                {groups.map((g) => (
                  <section key={g.label} aria-label={g.label}>
                    <GroupHeading label={g.label} count={g.items.length} />
                    <div className="mt-1 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card divide-y divide-border/60">
                      {g.items.map((n, i) => (
                        <NotificationRow
                          key={n.id} n={n} index={i} onOpen={open}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
            {feed.hasMore ? (
              <Button
                type="button" variant="outline" className="press min-h-12 w-full rounded-xl"
                onClick={feed.loadMore} disabled={feed.loadingMore}
              >
                {feed.loadingMore && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {feed.loadingMore ? "Loading" : "Load more"}
              </Button>
            ) : (
              <p className="py-2 text-center text-sm text-muted-foreground">You've reached the end</p>
            )}
          </>
        )}
      </div>
      {confirmDialog}
    </AppLayout>
  );
}
