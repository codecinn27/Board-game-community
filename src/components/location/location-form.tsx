"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { saveLocation } from "@/app/[locale]/location/actions";
import {
  FormError,
  HiddenContext,
  SubmitButton,
} from "@/components/auth/form-parts";
import { FieldGroup } from "@/components/ui/field";
import { initialState } from "@/lib/auth/state";
import { LocationPicker } from "./location-picker";

type LocationFormProps = {
  currentCountry: string | null;
  currentState: string | null;
};

/** The Location section on `/me` (spec 0019, AC-7): pick, save, "Saved." */
export function LocationForm({
  currentCountry,
  currentState,
}: LocationFormProps) {
  const t = useTranslations("location.me");
  const [state, formAction, pending] = useActionState(
    saveLocation,
    initialState,
  );

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        <HiddenContext />
        <input type="hidden" name="mode" value="me" />
        <FormError error={state.error} look="plain" />
        {state.ok ? (
          <p role="status" className="text-sm text-primary">
            {t("saved")}
          </p>
        ) : null}
        <LocationPicker
          look="plain"
          defaultCountry={state.values?.locationCountry ?? currentCountry}
          defaultState={state.values?.locationState ?? currentState}
          error={state.fields?.location}
        />
        <SubmitButton
          label={t("save")}
          pendingLabel={t("saving")}
          pending={pending}
          look="plain"
        />
      </FieldGroup>
    </form>
  );
}
