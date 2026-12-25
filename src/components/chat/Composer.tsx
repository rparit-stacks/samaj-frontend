import { useLayoutEffect, useRef, type ChangeEvent, type FormEvent } from "react";
import { FileText, Image as ImageIcon, Paperclip, Reply, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ChatMessageItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { FILE_ACCEPT, IMAGE_ACCEPT } from "./chat-utils";

export function ReplyBar({ reply, onCancel }: { reply: ChatMessageItem; onCancel: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-t border-border/70 bg-muted/40 px-4 py-2">
      <Reply className="h-4 w-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 border-l-[3px] border-primary pl-2.5">
        <p className="text-xs font-semibold text-primary">Replying to {reply.senderDisplayName}</p>
        <p className="truncate text-sm text-muted-foreground">
          {reply.deleted ? "Deleted message" : reply.content || (reply.type !== "TEXT" ? `[${reply.type}]` : "")}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel reply"
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

interface ComposerProps {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onTyping: () => void;
  onPickFile: (file: File) => void;
  disabled?: boolean;
  bottomSafe: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
}

export function Composer({ value, onChange, onSend, onTyping, onPickFile, disabled, bottomSafe, inputRef }: ComposerProps) {
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Auto-grow up to 4 lines (24 px line height at 16 px text).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 24 * 4 + 24)}px`;
  }, [value, inputRef]);

  const canSend = !!value.trim() && !disabled;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    onSend();
    inputRef.current?.focus({ preventScroll: true });
  };
  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPickFile(file);
  };

  return (
    <form
      onSubmit={submit}
      className={cn("shrink-0 border-t border-border/70 bg-background px-2 pt-2", bottomSafe ? "pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]" : "pb-2")}
    >
      <input ref={photoRef} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={picked} />
      <input ref={fileRef} type="file" accept={FILE_ACCEPT} className="hidden" onChange={picked} />
      <div className="flex items-end gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label="Attach a photo or file"
              className="press flex h-12 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Paperclip className="h-5 w-5 -rotate-45" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-48">
            <DropdownMenuItem className="min-h-[44px] gap-2" onSelect={() => photoRef.current?.click()}>
              <ImageIcon className="h-4 w-4" aria-hidden /> Photo
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-[44px] gap-2" onSelect={() => fileRef.current?.click()}>
              <FileText className="h-4 w-4" aria-hidden /> Document
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <textarea
          ref={inputRef}
          value={value}
          rows={1}
          disabled={disabled}
          onChange={(e) => {
            onChange(e.target.value);
            if (e.target.value.trim()) onTyping();
          }}
          onKeyDown={(e) => {
            // Enter sends with a hardware keyboard; on touch keyboards it adds a line.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) {
              e.preventDefault();
              if (canSend) {
                onSend();
              }
            }
          }}
          placeholder="Write a message"
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          className="min-h-[48px] min-w-0 flex-1 resize-none rounded-3xl border border-input bg-card px-4 py-3 text-base leading-6 shadow-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <Button type="submit" size="icon" className="press h-12 w-12 shrink-0 rounded-full" disabled={!canSend} aria-label="Send message">
          <Send className="h-5 w-5" />
        </Button>
      </div>
    </form>
  );
}
