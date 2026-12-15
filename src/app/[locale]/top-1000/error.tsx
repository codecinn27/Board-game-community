"use client";

import { useTranslations } from "next-intl";
import { ShelfError } from "@/components/shelf/shelf-error";

// Backstop for any throw the page does not catch (Next 16 hands the boundary
// `retry()`, which re-fetches).
export default function TopRouteError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("top1000");

  return (
    <div className="flex flex-col gap-4">
      <ShelfError
        heading={t("heading")}
        title={t("error.title")}
        body={t("error.body")}
        retryLabel={t("error.retry")}
        onRetry={retry}
      />
    </div>
  );
}
