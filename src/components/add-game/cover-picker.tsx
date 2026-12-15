"use client";

import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { coverTheme } from "@/lib/design/cover-tint";
import { shrinkCover, type CoverError, type ShrunkCover } from "./shrink-cover";

type CoverPickerProps = {
  value: ShrunkCover | null;
  onChange: (value: ShrunkCover | null) => void;
  /** A message from the server (the picture was refused). */
  serverError?: boolean;
  disabled?: boolean;
};

/** The optional cover field: pick, shrink in the browser, preview. */
export function CoverPicker({
  value,
  onChange,
  serverError,
  disabled,
}: CoverPickerProps) {
  const t = useTranslations("addGame.form.cover");
  const id = useId();
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<CoverError | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // One object URL per picture, given back when it changes or the field goes.
  const blob = value?.blob ?? null;
  useEffect(() => {
    if (blob === null) return;
    const url = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL only exists after mount
    setPreview(url);
    return () => {
      URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [blob]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setWorking(true);
    setError(null);
    try {
      onChange(await shrinkCover(file));
    } catch (problem) {
      // A failed pick keeps the picture that was there before.
      setError(
        problem === "coverTooBig" || problem === "coverTooDetailed"
          ? problem
          : "coverUnreadable",
      );
    } finally {
      setWorking(false);
      // So the same file (or a second photo) can be picked again.
      if (gallery.current) gallery.current.value = "";
      if (camera.current) camera.current.value = "";
    }
  }

  const shown = error ?? (serverError ? "coverUnreadable" : null);
  const tint = value === null ? null : coverTheme(value.tint).tint;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {t("label")}
      </label>
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
      <div className="flex items-center gap-3">
        <div
          className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted"
          style={tint === null ? undefined : { backgroundColor: tint }}
        >
          {working ? (
            <Loader2 aria-hidden className="size-6 animate-spin" />
          ) : preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local blob preview
            <img
              src={preview}
              alt={t("previewAlt")}
              className="size-full object-cover object-top"
            />
          ) : (
            <ImagePlus aria-hidden className="size-6 text-muted-foreground" />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {/* Two hidden inputs feed the same `pick`: the gallery one, which the
              label points at, and a camera one that asks for the back camera. */}
          <input
            ref={gallery}
            id={id}
            type="file"
            accept="image/*"
            hidden
            disabled={disabled || working}
            onChange={(event) => void pick(event.target.files?.[0])}
          />
          <input
            ref={camera}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            disabled={disabled || working}
            onChange={(event) => void pick(event.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            {/* Touch devices only: a mouse has no camera to open. */}
            <Button
              type="button"
              className="hidden h-11 pointer-coarse:inline-flex"
              disabled={disabled || working}
              aria-describedby={shown ? `${id}-error` : undefined}
              onClick={() => camera.current?.click()}
            >
              <Camera aria-hidden />
              {t("takePhoto")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={disabled || working}
              aria-describedby={shown ? `${id}-error` : undefined}
              onClick={() => gallery.current?.click()}
            >
              <ImagePlus aria-hidden />
              {t("chooseFile")}
            </Button>
          </div>
          {value !== null ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 self-start"
              disabled={disabled}
              onClick={() => {
                setError(null);
                onChange(null);
              }}
            >
              <X aria-hidden />
              {t("remove")}
            </Button>
          ) : null}
        </div>
      </div>
      {shown ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {t(shown)}
        </p>
      ) : null}
    </div>
  );
}
