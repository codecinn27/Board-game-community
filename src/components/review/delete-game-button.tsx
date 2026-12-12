"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteGame } from "@/app/[locale]/admin/review/actions";
import { ConfirmDialog } from "@/components/community/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Every string the button and its dialog show, built on the server. */
export type DeleteGameLabels = {
  button: string;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  error: string;
};

type DeleteGameButtonProps = {
  gameId: number;
  labels: DeleteGameLabels;
  /** Runs after a delete, before the refresh (the editor closes itself). */
  onDeleted?: () => void;
  disabled?: boolean;
  className?: string;
};

/**
 * The super admin's Delete on a Review row and in the editor footer (spec 0013
 * amendment, AC-32 to AC-38). Nothing changes until the dialog is confirmed,
 * and the dialog cannot close while the delete runs.
 */
export function DeleteGameButton({
  gameId,
  labels,
  onDeleted,
  disabled = false,
  className,
}: DeleteGameButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function openDialog() {
    setFailed(false);
    setOpen(true);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await deleteGame(gameId);
      // Already gone counts as done (AC-38).
      if (result.status === "ok" || result.status === "notFound") {
        setOpen(false);
        onDeleted?.();
        router.refresh();
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn(
          "h-11 border-destructive/50 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive",
          className,
        )}
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={openDialog}
      >
        <Trash2 aria-hidden />
        {labels.button}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          // Escape and a tap outside do nothing while the delete runs.
          if (!busy) setOpen(next);
        }}
        title={labels.title}
        body={labels.body}
        confirmLabel={labels.confirm}
        cancelLabel={labels.cancel}
        busy={busy}
        danger
        error={failed ? labels.error : undefined}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
