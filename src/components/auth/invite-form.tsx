"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { verifyInvite } from "@/app/[locale]/sign-in/actions";
import { FieldGroup } from "@/components/ui/field";
import { VIA_GOOGLE } from "@/lib/auth/via-google";
import { inviteFromHash } from "@/lib/community/join-link";
import { AuthField } from "./auth-field";
import { FormError, HiddenContext, SubmitButton } from "./form-parts";
import { Turnstile } from "./turnstile";
import { useAuthForm } from "./use-auth-form";

type InviteFormProps = {
  siteKey: string;
  next: string;
  viaGoogle: boolean;
};

/** Step one of Create account: only the shared invite code (spec 0010). */
export function InviteForm({ siteKey, next, viaGoogle }: InviteFormProps) {
  const t = useTranslations("auth");
  const { state, formAction, pending, token, setToken, attempt } =
    useAuthForm(verifyInvite);
  const form = useRef<HTMLFormElement>(null);

  // A join link carries the code after `#` (spec 0016, AC-5). It is read once,
  // put in the field, and taken out of the address bar.
  useEffect(() => {
    const code = inviteFromHash(window.location.hash);
    if (code === null) return;
    const input = form.current?.elements.namedItem("code");
    if (input instanceof HTMLInputElement) input.value = code;
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }, []);

  return (
    <form ref={form} action={formAction} noValidate>
      <FieldGroup>
        <HiddenContext next={next} />
        {viaGoogle ? (
          <input type="hidden" name="via" value={VIA_GOOGLE} />
        ) : null}
        <input type="hidden" name="turnstileToken" value={token} />
        <FormError error={state.error} />
        <AuthField
          name="code"
          label="inviteCode"
          hint="inviteCode"
          autoComplete="off"
          error={state.fields?.code}
        />
        <Turnstile key={attempt} siteKey={siteKey} onToken={setToken} />
        <SubmitButton
          label={t("invite.submit")}
          pendingLabel={t("invite.pending")}
          pending={pending}
          disabled={token === ""}
        />
      </FieldGroup>
    </form>
  );
}
