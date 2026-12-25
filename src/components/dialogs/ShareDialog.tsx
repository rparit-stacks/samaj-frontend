import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Facebook, Linkedin, Mail, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { PUBLIC_SITE_URL, shareUrl as nativeShare } from "@/lib/shareLinks";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What is being shared; shown under the heading so people know what they are sending. */
  title?: string;
  /** Defaults to the public site. Local addresses are rewritten to the public site automatically. */
  url?: string;
  onCopy?: () => void;
}

/** Recipients cannot open localhost / LAN addresses, so swap them for the public site address. */
function toPublicUrl(raw: string): string {
  try {
    const u = new URL(raw, PUBLIC_SITE_URL);
    if (/^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(u.hostname)) {
      return `${PUBLIC_SITE_URL}${u.pathname}${u.search}${u.hash}`;
    }
    return u.toString();
  } catch {
    return PUBLIC_SITE_URL;
  }
}

/** The X logo is not part of lucide-react. */
function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some WebViews block the async clipboard API: fall back to the old selection-based copy.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function ShareDialog({ open, onOpenChange, title, url = PUBLIC_SITE_URL, onCopy }: ShareDialogProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const link = useMemo(() => toPublicUrl(url), [url]);
  const message = title?.trim() || "Samaj";
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const handleCopy = async () => {
    if (await copyText(link)) {
      setCopied(true);
      onCopy?.();
      toast({ title: "Link copied", description: "You can now paste it anywhere." });
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
      toast({
        title: "Couldn't copy automatically",
        description: "The link is selected. Press and hold it to copy.",
        variant: "destructive",
      });
    }
  };

  const handleNativeShare = async () => {
    const result = await nativeShare({ url: link, title: message });
    if (result === "failed") {
      toast({ title: "Couldn't open sharing", description: "Use one of the options below instead.", variant: "destructive" });
      return;
    }
    if (result === "shared") onOpenChange(false);
  };

  const text = encodeURIComponent(`${message} ${link}`);
  const options = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      icon: <MessageCircle className="h-6 w-6" aria-hidden />,
      tone: "bg-[#25D366]",
      href: `https://wa.me/?text=${text}`,
      external: true,
    },
    {
      id: "facebook",
      label: "Facebook",
      icon: <Facebook className="h-6 w-6" aria-hidden />,
      tone: "bg-[#1877F2]",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
      external: true,
    },
    {
      id: "x",
      label: "X",
      icon: <XLogo className="h-5 w-5" />,
      tone: "bg-foreground",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodeURIComponent(link)}`,
      external: true,
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      icon: <Linkedin className="h-6 w-6" aria-hidden />,
      tone: "bg-[#0A66C2]",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`,
      external: true,
    },
    {
      id: "email",
      label: "Email",
      icon: <Mail className="h-6 w-6" aria-hidden />,
      tone: "bg-primary",
      href: `mailto:?subject=${encodeURIComponent(message)}&body=${encodeURIComponent(link)}`,
      external: false,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Don't auto-focus the first control: it would flash a focus ring and highlight the link. */}
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-primary" aria-hidden />
            Share
          </DialogTitle>
          <DialogDescription className="line-clamp-2">{title?.trim() ? title : "Share this link"}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {canNativeShare && (
            <Button type="button" onClick={() => void handleNativeShare()} className="press h-12 w-full rounded-xl">
              <Share2 className="h-5 w-5" aria-hidden />
              Share using your apps
            </Button>
          )}

          <div className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5">
            {options.map((o) => (
              <a
                key={o.id}
                href={o.href}
                {...(o.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="press group flex min-h-[88px] select-none flex-col items-center gap-2 rounded-2xl p-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-sm ${o.tone}`}>
                  {o.icon}
                </span>
                <span className="text-xs font-medium text-foreground">{o.label}</span>
              </a>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="share-link">Link</Label>
            <div className="flex items-center gap-2">
              <Input
                id="share-link"
                ref={inputRef}
                readOnly
                value={link}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 text-sm"
              />
              <Button
                type="button"
                onClick={() => void handleCopy()}
                variant={copied ? "success" : "default"}
                className="press h-12 shrink-0 rounded-xl px-4 md:h-10"
                aria-live="polite"
              >
                {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
