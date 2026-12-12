"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { clearSheetCache } from "@/components/game-sheet/sheet-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Two shelves of four game boxes. Whole class names, so Tailwind finds them.
const SHELVES = [
  [
    "h-22 w-13.5 bg-cover-1",
    "h-17.5 w-9.5 bg-cover-2",
    "h-20 w-16.5 bg-cover-3",
    "h-23.5 w-11.5 bg-cover-4",
  ],
  [
    "h-16.5 w-17.5 bg-cover-5",
    "h-22.5 w-11 bg-cover-6",
    "h-19 w-14.5 bg-cover-1",
    "h-21 w-10 bg-cover-3",
  ],
] as const;

const STAGGER_SECONDS = 0.12;

/**
 * The submit button of the sign out form. While the sign out runs, it covers the
 * whole screen with game boxes going back on the shelf (spec 0015, AC-16).
 */
export function SignOutButton() {
  const t = useTranslations("auth.me");
  const { pending } = useFormStatus();

  // Whatever the member's sheets showed, such as owners' locations, goes too.
  useEffect(() => {
    if (pending) clearSheetCache();
  }, [pending]);

  return (
    <>
      <Button
        type="submit"
        variant="outline"
        disabled={pending}
        className="h-11 w-full text-base"
      >
        {t("signOut")}
      </Button>
      {/* Always on the page, so a screen reader hears the text arrive. */}
      <div
        role="status"
        className={cn(
          pending
            ? "fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 bg-background p-6"
            : "sr-only",
        )}
      >
        {pending ? (
          <>
            <div aria-hidden className="flex w-70 flex-col gap-7">
              {SHELVES.map((boxes, shelf) => (
                <div key={shelf}>
                  <div className="flex h-24 items-end gap-2 px-3">
                    {boxes.map((box, index) => (
                      <span
                        key={box}
                        className={cn(
                          "rounded-t-lg rounded-b-xs motion-safe:animate-pulse",
                          box,
                        )}
                        style={{
                          animationDelay: `${(shelf * boxes.length + index) * STAGGER_SECONDS}s`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="h-2.5 rounded-sm bg-border" />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 text-center">
              <p className="text-2xl font-semibold">{t("signingOutTitle")}</p>
              <p className="text-muted-foreground">{t("signingOutBody")}</p>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
