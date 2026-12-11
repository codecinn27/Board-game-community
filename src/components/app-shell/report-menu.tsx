"use client";

import { Copy, Flag, Mail, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { reportLinks, type ReportContact } from "@/lib/report/contact";
import { cn } from "@/lib/utils";

const MESSAGE_MS = 2000;

const itemClass = "min-h-11 gap-3 px-3 py-2 text-base";

/**
 * Report an issue (spec 0022): WhatsApp, email, or copy the address. Nothing is
 * sent or stored by the app; the links open the person's own apps.
 */
export function ReportMenu({ contact }: { contact: ReportContact }) {
  const t = useTranslations("shell.report");
  const [pageUrl, setPageUrl] = useState("");
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  function say(text: string) {
    setStatus(text);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(""), MESSAGE_MS);
  }

  async function copy(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      say(t("copied"));
    } catch {
      say(t("copyFailed", { email }));
    }
  }

  const links = reportLinks({
    contact,
    message: t("message", { url: pageUrl }),
    subject: t("subject"),
  });
  const { email } = contact;

  return (
    <>
      <DropdownMenu
        // Read the address when the menu opens, so no usePathname (and no
        // Suspense) is needed.
        onOpenChange={(open) => {
          if (open) setPageUrl(window.location.href);
        }}
      >
        <DropdownMenuTrigger
          aria-label={t("label")}
          className={cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-popup-open:bg-accent data-popup-open:text-accent-foreground motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out md:px-2.5",
          )}
        >
          <Flag aria-hidden className="size-5" />
          <span aria-hidden className="hidden md:inline">
            {t("short")}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="px-3 py-2 text-sm">
              {t("heading")}
            </DropdownMenuLabel>
            {links.whatsapp === null ? null : (
              <DropdownMenuItem
                className={itemClass}
                render={
                  <a
                    href={links.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <MessageCircle aria-hidden className="size-5" />
                <span className="flex flex-col">
                  {t("whatsapp")}
                  <span className="text-xs text-muted-foreground">
                    {t("whatsappHint")}
                  </span>
                </span>
              </DropdownMenuItem>
            )}
            {email === null || links.email === null ? null : (
              <>
                <DropdownMenuItem
                  className={itemClass}
                  render={<a href={links.email} />}
                >
                  <Mail aria-hidden className="size-5" />
                  <span className="flex flex-col">
                    {t("email")}
                    <span className="text-xs break-all text-muted-foreground">
                      {email}
                    </span>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={itemClass}
                  onClick={() => void copy(email)}
                >
                  <Copy aria-hidden className="size-5" />
                  {t("copy")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Always in the page, so screen readers hear the change. It hangs under
          the header, which is the positioned ancestor. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute inset-x-0 top-full flex justify-end px-(--page-gutter) pt-2"
      >
        {status === "" ? null : (
          <p className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium break-all text-background shadow-md">
            {status}
          </p>
        )}
      </div>
    </>
  );
}
