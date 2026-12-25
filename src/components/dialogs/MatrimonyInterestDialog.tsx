import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { CheckCircle2, Heart, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { friendlyErrorText } from "@/lib/errors";
import { matrimonyApi } from "@/lib/api";

const MESSAGE_LIMIT = 500;

interface MatrimonyInterestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** My active matrimony profile id */
  fromProfileId: string;
  toProfileId?: string;
  profile?: {
    name: string;
    avatar?: string;
    age: number;
    profession: string;
    city: string;
  };
  /** True when an interest to this profile is already pending or accepted. */
  alreadySent?: boolean;
  onSuccess?: () => void;
}

function initialsOf(name: string): string {
  return name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "M";
}

export function MatrimonyInterestDialog({
  open,
  onOpenChange,
  fromProfileId,
  toProfileId,
  profile,
  alreadySent = false,
  onSuccess,
}: MatrimonyInterestDialogProps) {
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<"interest" | "success">("interest");
  const submitted = useRef(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sendMutation = useMutation({
    mutationFn: () =>
      matrimonyApi.sendInterest({
        fromProfileId,
        toProfileId: toProfileId!,
        message: message.trim() || undefined,
      }),
    onSuccess: () => {
      setStep("success");
      onSuccess?.();
      void queryClient.invalidateQueries({ queryKey: ["matrimony-interests"] });
    },
    onError: (err: unknown) => {
      submitted.current = false;
      toast({ title: "Could not send interest", description: friendlyErrorText(err), variant: "destructive" });
    },
  });

  const handleSendInterest = () => {
    if (!toProfileId || !fromProfileId || submitted.current || alreadySent) return;
    submitted.current = true;
    sendMutation.mutate();
  };

  const handleClose = () => {
    if (sendMutation.isPending) return;
    submitted.current = false;
    sendMutation.reset();
    setStep("interest");
    setMessage("");
    onOpenChange(false);
  };

  if (!profile || !toProfileId) return null;

  const summaryLine = [profile.age > 0 ? `${profile.age} yrs` : "", profile.profession, profile.city]
    .filter(Boolean)
    .join(" · ");

  const recipient = (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-3">
      <Avatar className="h-14 w-14 shrink-0">
        <AvatarImage src={profile.avatar} alt={profile.name} />
        <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
          {initialsOf(profile.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">To</p>
        <p className="truncate text-base font-semibold leading-tight">{profile.name}</p>
        {summaryLine && <p className="mt-0.5 truncate text-sm text-muted-foreground">{summaryLine}</p>}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        {step === "interest" && alreadySent ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-success" aria-hidden />
                Interest already sent
              </DialogTitle>
              <DialogDescription>
                You have already shown interest in this profile. You will be notified when they respond.
              </DialogDescription>
            </DialogHeader>
            {recipient}
            <DialogFooter>
              <Button className="press" onClick={handleClose}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : step === "interest" ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-primary" aria-hidden />
                Send interest
              </DialogTitle>
              <DialogDescription>
                {profile.name} will see your interest and can accept or decline it.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
              {recipient}

              <div className="space-y-2">
                <Label htmlFor="interest-message">Message (optional)</Label>
                <Textarea
                  id="interest-message"
                  placeholder="e.g. A short, respectful introduction about yourself"
                  value={message}
                  maxLength={MESSAGE_LIMIT}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  disabled={sendMutation.isPending}
                />
                <p className="text-right text-xs text-muted-foreground" aria-live="polite">
                  {message.length}/{MESSAGE_LIMIT}
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" className="press" onClick={handleClose} disabled={sendMutation.isPending}>
                Cancel
              </Button>
              <Button className="press gap-2" onClick={handleSendInterest} disabled={sendMutation.isPending}>
                {sendMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Heart className="h-4 w-4" aria-hidden />
                )}
                {sendMutation.isPending ? "Sending…" : "Send interest"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-4 py-4 text-center" role="status">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
                <CheckCircle2 className="h-8 w-8 text-success" aria-hidden />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Interest sent</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your interest was sent to {profile.name}. You will be notified when they respond.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button className="press" onClick={handleClose}>
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
