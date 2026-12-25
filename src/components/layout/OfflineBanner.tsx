import { useEffect, useRef, useState } from "react";
import { CheckCircle2, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { cn } from "@/lib/utils";

/**
 * Slim status strip: appears while offline, confirms briefly when the connection returns,
 * then disappears. Never blocks taps on the content below it.
 */
export function OfflineBanner() {
  const online = useOnlineStatus();
  const [showRestored, setShowRestored] = useState(false);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      setShowRestored(false);
      return;
    }
    if (wasOffline.current) {
      wasOffline.current = false;
      setShowRestored(true);
      const t = window.setTimeout(() => setShowRestored(false), 2500);
      return () => window.clearTimeout(t);
    }
  }, [online]);

  if (online && !showRestored) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rise-in",
        online ? "bg-success text-success-foreground" : "bg-foreground text-background",
      )}
    >
      {online ? (
        <>
          <CheckCircle2 className="h-4 w-4" aria-hidden /> Back online
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4" aria-hidden /> You're offline. Some things may not load.
        </>
      )}
    </div>
  );
}
