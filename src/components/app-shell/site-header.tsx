import { Dices } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { hasLocale, htmlLang, routing } from "@/i18n/routing";
import { reportContact, type ReportContact } from "@/lib/report/contact";
import { cn } from "@/lib/utils";
import { LanguageMenu, type LanguageOption } from "./language-menu";
import { NavLink } from "./nav-link";
import { NavMenu } from "./nav-menu";
import { ReportMenu } from "./report-menu";
import { type ShellCell } from "./shell-tabs";

type SiteHeaderProps = {
  /** Already filtered by the 2 tab rule; empty hides the inline links. */
  tabs: ShellCell[];
  /** `static` drops the sticky positioning, for the `/design` preview. */
  position?: "sticky" | "static";
  /** Overrides the real path, for the `/design` preview. */
  pathname?: string;
  /** Used when no contact is configured, for the `/design` preview. */
  fallbackContact?: ReportContact;
};

export async function SiteHeader({
  tabs,
  position = "sticky",
  pathname,
  fallbackContact,
}: SiteHeaderProps) {
  const [t, tLanguage, locale] = await Promise.all([
    getTranslations("shell"),
    getTranslations("common.language"),
    getLocale(),
  ]);
  const current = hasLocale(locale) ? locale : routing.defaultLocale;
  const options: LanguageOption[] = routing.locales.map((value) => ({
    locale: value,
    name: tLanguage(`names.${value}`),
    lang: htmlLang[value],
  }));
  const label = tLanguage("label", { name: tLanguage(`names.${current}`) });
  // Written out, not looked up by name, so Next sees both vars (spec 0022).
  const contact =
    reportContact(process.env.REPORT_WHATSAPP, process.env.REPORT_EMAIL) ??
    fallbackContact;

  return (
    <header
      className={cn(
        "z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75",
        position === "sticky" && "sticky top-0",
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-screen-2xl items-center justify-between gap-4 px-(--page-gutter)">
        <Link
          href="/"
          className="-ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg px-2 text-lg font-semibold tracking-tight whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Dices aria-hidden className="size-6 text-primary" />
          <span>{t("brand")}</span>
        </Link>

        <div className="flex items-center gap-1">
          {tabs.length > 0 ? (
            <nav aria-label={t("nav.label")} className="hidden md:block">
              <ul className="flex items-center gap-1">
                {tabs.map((tab) => (
                  <li key={tab.kind === "link" ? tab.key : "menu"}>
                    {tab.kind === "link" ? (
                      <NavLink
                        href={tab.href}
                        icon={tab.icon}
                        label={tab.label}
                        variant="inline"
                        pathname={pathname}
                      />
                    ) : (
                      <NavMenu
                        label={tab.label}
                        items={tab.items}
                        variant="inline"
                        pathname={pathname}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {contact ? <ReportMenu contact={contact} /> : null}
          <LanguageMenu current={current} label={label} options={options} />
        </div>
      </div>
    </header>
  );
}
