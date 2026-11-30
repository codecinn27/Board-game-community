"use client";

import { Dices, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import {
  removeInviteCode,
  saveInviteCode,
  type CodeResult,
} from "@/app/[locale]/admin/community/actions";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  checkInviteCode,
  generateInviteCode,
} from "@/lib/community/invite-code";
import { ConfirmDialog } from "./confirm-dialog";

type Message = "saved" | "removed" | "invalid" | "forbidden" | "error";

/** Super admin only: set, generate, or remove the code (AC-6, AC-8). */
export function ChangeCodeForm({ hasCode }: { hasCode: boolean }) {
  const t = useTranslations("admin.community.change");
  const locale = useLocale();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function run(
    kind: "save" | "remove",
    action: () => Promise<CodeResult>,
  ) {
    setBusy(kind);
    setMessage(null);
    let status: CodeResult["status"] = "error";
    try {
      status = (await action()).status;
    } catch {
      // A lost connection reads the same as a failed save.
    }
    if (status === "ok") {
      setValue("");
      setMessage(kind === "save" ? "saved" : "removed");
    } else {
      setMessage(status);
    }
    setConfirming(false);
    setBusy(null);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    if (checkInviteCode(value) === null) {
      setMessage("invalid");
      return;
    }
    void run("save", () => saveInviteCode(value, locale));
  }

  const invalid = message === "invalid";
  const done = message === "saved" || message === "removed";

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={save} noValidate className="flex flex-col gap-3">
        <Field data-invalid={invalid ? true : undefined}>
          <FieldLabel htmlFor="new-invite-code">{t("label")}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="new-invite-code"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setMessage(null);
              }}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={invalid || undefined}
              aria-describedby="new-invite-code-hint"
              className="h-11 min-w-0 flex-1 font-mono text-base"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11 px-4"
              onClick={() => {
                setValue(generateInviteCode());
                setMessage(null);
              }}
            >
              <Dices aria-hidden />
              {t("generate")}
            </Button>
          </div>
          <FieldDescription id="new-invite-code-hint">
            {t("hint")}
          </FieldDescription>
          {invalid ? <FieldError>{t("invalid")}</FieldError> : null}
        </Field>
        <Button
          type="submit"
          className="h-11 w-full text-base sm:w-auto sm:self-start sm:px-6"
          disabled={busy !== null || value.trim() === ""}
        >
          {busy === "save" ? (
            <Loader2 aria-hidden className="animate-spin" />
          ) : null}
          {t("save")}
        </Button>
      </form>

      {hasCode ? (
        <Button
          type="button"
          variant="destructive"
          className="h-11 w-full sm:w-auto sm:self-start sm:px-4"
          disabled={busy !== null}
          onClick={() => setConfirming(true)}
        >
          {t("remove")}
        </Button>
      ) : null}

      {done ? (
        <p role="status" className="text-sm font-medium text-primary">
          {t(message)}
        </p>
      ) : message === "forbidden" || message === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          {t(message)}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("removeTitle")}
        body={t("removeBody")}
        confirmLabel={t("remove")}
        cancelLabel={t("cancel")}
        busy={busy === "remove"}
        danger
        onConfirm={() => {
          if (busy === null) {
            void run("remove", () => removeInviteCode(locale));
          }
        }}
      />
    </div>
  );
}
