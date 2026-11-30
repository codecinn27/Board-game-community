"use client";

import { Copy, Link2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type InviteCodePanelProps = {
  /** Null means joining is open to everyone. */
  code: string | null;
  link: string | null;
};

const MESSAGE_MS = 2500;

/** The code with its two copy buttons, or the open warning (AC-4). */
export function InviteCodePanel({ code, link }: InviteCodePanelProps) {
  const t = useTranslations("admin.community.code");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  async function copy(text: string) {
    let worked = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      worked = false;
    }
    setMessage(worked ? t("copied") : t("copyFailed"));
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), MESSAGE_MS);
  }

  if (code === null || link === null) {
    return (
      <div className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4">
        <TriangleAlert
          aria-hidden
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{t("openTitle")}</p>
          <p className="text-sm">{t("openBody")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <p
        data-testid="invite-code"
        className="font-mono text-2xl font-semibold break-all select-all md:text-3xl"
      >
        {code}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" className="h-11 px-4" onClick={() => copy(code)}>
          <Copy aria-hidden />
          {t("copyCode")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 px-4"
          onClick={() => copy(link)}
        >
          <Link2 aria-hidden />
          {t("copyLink")}
        </Button>
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:-mt-3">
        {message}
      </p>
    </div>
  );
}
