"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  setMemberRole,
  type RoleResult,
} from "@/app/[locale]/admin/community/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "./confirm-dialog";

type MemberRoleButtonProps = {
  memberId: string;
  name: string;
  isAdmin: boolean;
  /** The account is disabled, so the button is off. */
  disabled: boolean;
};

type Problem = Exclude<RoleResult["status"], "ok">;

/** "Make admin" or "Remove admin", each after confirming (AC-12). */
export function MemberRoleButton({
  memberId,
  name,
  isAdmin,
  disabled,
}: MemberRoleButtonProps) {
  const t = useTranslations("admin.community.members");
  const locale = useLocale();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const label = isAdmin ? t("removeAdmin") : t("makeAdmin");

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    let status: RoleResult["status"] = "error";
    try {
      status = (
        await setMemberRole(memberId, isAdmin ? "member" : "admin", locale)
      ).status;
    } catch {
      // A lost connection reads the same as a failed save.
    }
    if (status !== "ok") setProblem(status);
    setConfirming(false);
    setBusy(false);
  }

  return (
    <div className="flex shrink-0 flex-col gap-1">
      <Button
        type="button"
        variant={isAdmin ? "outline" : "secondary"}
        className="h-11 px-4"
        disabled={disabled || busy}
        aria-label={t("buttonFor", { action: label, name })}
        onClick={() => setConfirming(true)}
      >
        {label}
      </Button>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`problem.${problem}`)}
        </p>
      ) : null}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={isAdmin ? t("removeTitle", { name }) : t("makeTitle", { name })}
        body={isAdmin ? t("removeBody") : t("makeBody")}
        confirmLabel={label}
        cancelLabel={t("cancel")}
        busy={busy}
        danger={isAdmin}
        onConfirm={() => void confirm()}
      />
    </div>
  );
}
