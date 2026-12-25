import { useCallback, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Loader2, Search, UserRound, ChevronRight, X } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { userApi, type UserProfile } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

function profileHref(p: UserProfile): string {
  if (p.profileKey) return `/profile/${encodeURIComponent(p.profileKey)}`;
  return `/user/${p.userId}`;
}

function initials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function MemberRowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
      <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3.5 w-1/4" />
        <Skeleton className="h-3.5 w-1/2" />
      </div>
    </div>
  );
}

export default function FindMembers() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = q.trim();
  const debouncedQ = useDebouncedValue(trimmed, 350);
  const enabled = debouncedQ.length >= 2;
  const waiting = trimmed.length >= 2 && trimmed !== debouncedQ;

  const infinite = useInfiniteQuery({
    queryKey: ["users", "search", debouncedQ],
    queryFn: ({ pageParam }) =>
      userApi.search(debouncedQ, { page: pageParam as number, size: 20 }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.number < last.totalPages - 1 ? last.number + 1 : undefined,
    enabled,
  });

  const flat = useMemo(
    () => infinite.data?.pages.flatMap((p) => p.content) ?? [],
    [infinite.data?.pages]
  );
  const total = infinite.data?.pages[0]?.totalElements;

  const onPull = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ["users", "search"] });
  }, [qc]);

  const clear = () => {
    setQ("");
    inputRef.current?.focus();
  };

  const showSkeleton = (enabled && infinite.isLoading) || waiting;

  return (
    <AppLayout title="Find people" pullToRefresh={onPull}>
      <div className="mx-auto max-w-lg space-y-4 p-4 md:p-6">
        <div className="space-y-2">
          <Label htmlFor="find-members-q" className="text-base font-semibold">
            Find a member
          </Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="find-members-q"
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. name, @handle, phone or email"
              className="pl-11 pr-12"
              autoComplete="off"
              enterKeyHint="search"
              inputMode="search"
            />
            {q.length > 0 && (
              <button
                type="button"
                onClick={clear}
                aria-label="Clear search"
                className="press absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {trimmed.length === 1
              ? "Type at least 2 characters to search."
              : "Search by name, profile id, email, phone, or full user id. Pull down to refresh."}
          </p>
        </div>

        {!enabled && !waiting && (
          <EmptyState
            icon={<UserRound className="h-12 w-12 text-muted-foreground" />}
            title="Search for a member"
            description="Results appear here as you type."
            className="rounded-2xl border border-dashed border-border bg-card/50"
          />
        )}

        {showSkeleton && (
          <div className="space-y-3" role="status" aria-label="Searching members">
            {Array.from({ length: 4 }).map((_, i) => (
              <MemberRowSkeleton key={i} />
            ))}
          </div>
        )}

        {enabled && !waiting && infinite.isError && (
          <ErrorState
            error={infinite.error}
            onRetry={() => void infinite.refetch()}
            retrying={infinite.isRefetching}
          />
        )}

        {enabled && !waiting && !infinite.isLoading && !infinite.isError && flat.length === 0 && (
          <EmptyState
            icon="users"
            title="No members found"
            description={`Nobody matches \u201c${debouncedQ}\u201d. Check the spelling or try another name, handle or phone.`}
            action={{ label: "Clear search", onClick: clear }}
          />
        )}

        {enabled && !waiting && flat.length > 0 && (
          <>
            <p className="px-1 text-sm text-muted-foreground" role="status">
              {typeof total === "number" ? total : flat.length} member{(typeof total === "number" ? total : flat.length) === 1 ? "" : "s"} found
            </p>
            <div className="space-y-3">
              {flat.map((p, i) => (
                <Link
                  key={p.userId}
                  to={profileHref(p)}
                  style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
                  className="press-sm rise-in flex min-h-[72px] items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar className="h-14 w-14 shrink-0">
                    <AvatarImage src={p.avatarUrl ?? undefined} alt={p.fullName || "Member"} />
                    <AvatarFallback className="bg-primary/10 text-primary">{initials(p.fullName)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{p.fullName || "Member"}</p>
                    {p.profileKey && (
                      <p className="truncate text-sm text-muted-foreground">@{p.profileKey}</p>
                    )}
                    {(p.city || p.profession) && (
                      <p className="truncate text-sm text-muted-foreground">
                        {[p.profession, p.city].filter(Boolean).join(" \u00b7 ")}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              ))}
            </div>
          </>
        )}

        {enabled && !waiting && infinite.hasNextPage && (
          <Button
            variant="outline"
            className="w-full"
            disabled={infinite.isFetchingNextPage}
            onClick={() => void infinite.fetchNextPage()}
          >
            {infinite.isFetchingNextPage ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading
              </>
            ) : (
              "Load more"
            )}
          </Button>
        )}
      </div>
    </AppLayout>
  );
}
