import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, Loader2, Search, UserSearch, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chatApi, userApi, type UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { MemberRow } from "./ChatListParts";

/** Member search as a bottom sheet (phones) / card (desktop). Opens or creates a direct chat. */
export function NewChatDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [uuid, setUuid] = useState("");
  const [showUuid, setShowUuid] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const debounced = useDebouncedValue(q.trim(), 300);
  const enabled = debounced.length >= 2;

  useEffect(() => {
    if (!open) {
      setQ("");
      setUuid("");
      setShowUuid(false);
      setOpeningId(null);
    }
  }, [open]);

  const search = useQuery({
    queryKey: ["users", "search", "chatPicker", debounced],
    queryFn: () => userApi.search(debounced, { page: 0, size: 15 }),
    enabled: open && enabled,
  });

  const openChat = async (userId: string) => {
    setOpeningId(userId);
    try {
      const conv = await chatApi.openDirect(userId);
      onOpenChange(false);
      void qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      navigate(`/chat/${conv.id}`);
    } catch (e) {
      toast.error(friendlyErrorText(e));
    } finally {
      setOpeningId(null);
    }
  };

  const pick = (m: UserProfile) => {
    if (m.userId === user?.id) {
      toast.info("You cannot chat with yourself.");
      return;
    }
    void openChat(m.userId);
  };

  const results = search.data?.content ?? [];
  const busy = openingId !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New chat</DialogTitle>
          <DialogDescription>Search for a member by name to start a conversation.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="chat-member-search">Find a member</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="chat-member-search"
                type="search"
                autoComplete="off"
                placeholder="e.g. Rohit Sharma"
                className="pl-10 pr-11"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQ("")}
                  className="press absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="min-h-[96px] max-h-[40dvh] space-y-2 overflow-y-auto" aria-live="polite">
            {!enabled ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                <UserSearch className="h-7 w-7 text-primary/70" aria-hidden />
                Type at least 2 letters to search.
              </div>
            ) : search.isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : search.isError ? (
              <ErrorState compact error={search.error} onRetry={() => search.refetch()} retrying={search.isRefetching} />
            ) : results.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No members match "{debounced}".</p>
            ) : (
              results.map((m) => (
                <MemberRow key={m.userId} member={m} onPick={pick} busy={openingId === m.userId} disabled={busy} />
              ))
            )}
          </div>

          <div>
            <button
              type="button"
              aria-expanded={showUuid}
              onClick={() => setShowUuid((v) => !v)}
              className="press flex min-h-[44px] w-full items-center justify-between rounded-xl px-1 text-sm font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Have a member ID instead?
              <ChevronDown className={cn("h-4 w-4 transition-transform", showUuid && "rotate-180")} aria-hidden />
            </button>
            {showUuid && (
              <div className="mt-2 space-y-3 rounded-2xl border border-border bg-muted/30 p-3">
                <div className="space-y-2">
                  <Label htmlFor="chat-member-uuid">Member ID</Label>
                  <Input
                    id="chat-member-uuid"
                    autoComplete="off"
                    placeholder="e.g. 3f2b8c1e-0000-0000-0000-000000000000"
                    value={uuid}
                    onChange={(e) => setUuid(e.target.value)}
                  />
                </div>
                <Button
                  className="press w-full"
                  disabled={!uuid.trim() || busy}
                  onClick={() => {
                    const id = uuid.trim();
                    if (id === user?.id) {
                      toast.info("You cannot chat with yourself.");
                      return;
                    }
                    void openChat(id);
                  }}
                >
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                  Start chat
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
