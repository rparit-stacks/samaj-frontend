import { useCallback, useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for deletes and other irreversible actions. */
  destructive?: boolean;
}

/**
 * In-app replacement for window.confirm(), which does nothing inside the Android WebView
 * (it silently returns false). Usage:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (await confirm({ title: "Delete this?", destructive: true })) doDelete();
 *   ...render {confirmDialog} once in the component's JSX.
 */
export function useConfirm() {
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ options, resolve })),
    [],
  );

  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const o = pending?.options;
  const confirmDialog = (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && settle(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{o?.title}</AlertDialogTitle>
          {o?.description ? <AlertDialogDescription>{o.description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{o?.cancelLabel ?? "Cancel"}</AlertDialogCancel>
          <AlertDialogAction
            className={cn(o?.destructive && "bg-destructive text-destructive-foreground hover:bg-destructive/90")}
            onClick={() => settle(true)}
          >
            {o?.confirmLabel ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, confirmDialog };
}
