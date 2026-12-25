import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ResponsiveSheet } from "@/components/emergency/ResponsiveSheet";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  onSubmit: () => void;
  submitLabel?: string;
  saving?: boolean;
  /** When true, closing asks "Discard changes?" first. */
  dirty?: boolean;
  submitDisabled?: boolean;
}

/**
 * Create/edit form container: ResponsiveSheet + sectioned body + Cancel/Save bar with spinner
 * and an unsaved-changes confirmation. Fields go in `children` (use `space-y-5` groups).
 */
export function AdminFormSheet({
  open, onOpenChange, title, description, children, onSubmit,
  submitLabel = "Save", saving, dirty, submitDisabled,
}: Props) {
  const { confirm, confirmDialog } = useConfirm();
  const savingRef = useRef(saving);
  useEffect(() => { savingRef.current = saving; }, [saving]);

  const requestClose = async (next: boolean) => {
    if (next) return onOpenChange(true);
    if (savingRef.current) return;
    if (dirty) {
      const ok = await confirm({
        title: "Discard changes?",
        description: "You have unsaved changes. If you close now they will be lost.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        destructive: true,
      });
      if (!ok) return;
    }
    onOpenChange(false);
  };

  const handle = (e: FormEvent) => {
    e.preventDefault();
    if (!saving) onSubmit();
  };

  return (
    <>
      <ResponsiveSheet open={open} onOpenChange={requestClose} title={title} description={description}>
        <form onSubmit={handle} className="flex min-h-0 flex-1 flex-col gap-5" noValidate>
          <div className="space-y-5">{children}</div>
          <div className="sticky bottom-0 -mx-1 mt-auto flex flex-col-reverse gap-3 border-t border-border/60 bg-background px-1 pb-1 pt-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="press min-h-12 sm:min-h-10" onClick={() => requestClose(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" className="press min-h-12 sm:min-h-10" disabled={saving || submitDisabled}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              {submitLabel}
            </Button>
          </div>
        </form>
      </ResponsiveSheet>
      {confirmDialog}
    </>
  );
}
