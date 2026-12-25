import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { initialsOf } from "@/components/feeds/utils";
import type { ChatConversationItem } from "@/lib/api";
import { cn } from "@/lib/utils";

export function ChatDetailsSheet({
  open, onOpenChange, conv, name, avatarUrl,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  conv?: ChatConversationItem;
  name: string;
  avatarUrl?: string | null;
}) {
  const isGroup = conv?.type === "GROUP";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex h-full max-h-[100dvh] min-h-0 w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b bg-muted/30 px-5 pb-4 pt-6 pt-safe-top">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={avatarUrl ?? undefined} alt="" className="object-cover" />
              <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
                {isGroup ? <Users className="h-6 w-6" aria-hidden /> : initialsOf(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1 pr-8 text-left">
              <SheetTitle className="truncate text-xl">{name}</SheetTitle>
              <SheetDescription className="text-left">
                {isGroup ? `${conv?.participants.length ?? 0} people in this group` : "Direct message"}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1 basis-0">
          <div className="space-y-2 px-4 py-4">
            <h3 className="px-1 text-sm font-semibold text-muted-foreground">People</h3>
            {conv?.participants.map((p) => (
              <Link
                key={p.userId}
                to={`/user/${p.userId}`}
                onClick={() => onOpenChange(false)}
                className="press-sm flex min-h-[64px] items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-11 w-11 shrink-0">
                  <AvatarImage src={p.avatarUrl ?? undefined} alt="" className="object-cover" />
                  <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{initialsOf(p.displayName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.displayName}</p>
                  <p className="select-all truncate font-mono text-[11px] text-muted-foreground">{p.userId}</p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    p.role === "ADMIN" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {p.role === "ADMIN" ? "Admin" : "Member"}
                </span>
              </Link>
            ))}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
