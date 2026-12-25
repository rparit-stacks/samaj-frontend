import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Camera, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { userApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useQueryClient } from "@tanstack/react-query";

interface ChangeBackgroundDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUrl?: string | null;
  /** Called after a successful save with the new cover URL (or null if removed). */
  onUpdated?: (nextUrl: string | null) => void;
}

export function ChangeBackgroundDialog({ open, onOpenChange, currentUrl, onUpdated }: ChangeBackgroundDialogProps) {
  const [url, setUrl] = useState(currentUrl || "");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) setUrl(currentUrl || "");
  }, [open, currentUrl]);

  const unchanged = url === (currentUrl || "");

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const next = url.trim() || null;
      // Empty string clears the cover; null would leave it unchanged on the server.
      await userApi.updateProfile({ coverImageUrl: next ?? "" });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
      toast({ title: "Cover updated", description: "Your cover photo has been saved." });
      onUpdated?.(next);
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Could not update cover", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (saving ? undefined : onOpenChange(v))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            Cover photo
          </DialogTitle>
          <DialogDescription>Upload a wide photo for the top of your profile, then press Save.</DialogDescription>
        </DialogHeader>
        <ImageUploadField value={url} onChange={setUrl} folder="background" auth="user" variant="cover" label="Cover" />
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className="h-12" onClick={() => void handleSubmit()} disabled={saving || unchanged}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
