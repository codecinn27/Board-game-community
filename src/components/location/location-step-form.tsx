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

/** The form on the "Where are you?" step (spec 0019, AC-4). */
export function LocationStepForm({ next }: { next: string }) {
  const t = useTranslations("location.step");
  const [state, formAction, pending] = useActionState(
    saveLocation,
    initialState,
  );

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        <HiddenContext next={next} />
        <input type="hidden" name="mode" value="step" />
        <FormError error={state.error} />
        <LocationPicker
          look="scene"
          defaultCountry={state.values?.locationCountry}
          defaultState={state.values?.locationState}
          error={state.fields?.location}
        />
        <SubmitButton
          label={t("submit")}
          pendingLabel={t("pending")}
          pending={pending}
        />
        <p className="px-2 text-center text-sm text-auth-ink-muted">
          {t("note")}
        </p>
      </FieldGroup>
    </form>
  );
}
