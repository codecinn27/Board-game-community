import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { signOut } from "@/app/[locale]/me/actions";
import { AuthCard } from "@/components/auth/auth-scene";
import { SheetCacheReset } from "@/components/game-sheet/sheet-cache-reset";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { redirect } from "@/i18n/navigation";
import { safeNext } from "@/lib/auth/safe-next";
import { getViewer } from "@/lib/auth/viewer";
import { afterLocationNext } from "@/lib/location/next";
import { needsLocation } from "@/lib/location/rules";
import { createClient } from "@/lib/supabase/server";
import { LocationStepForm } from "./location-step-form";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The "Where are you?" body (spec 0019, AC-4). It reads the session and
 * `searchParams`, so it runs under Suspense. A guest is sent to sign in; a
 * member who no longer needs a location, or who is disabled, goes on to
 * `next`. A failed profile read still shows the form (AC-13).
 */
export async function LocationContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, viewer, locale] = await Promise.all([
    searchParams,
    getViewer(),
    getLocale(),
  ]);
  const next = afterLocationNext(safeNext(first(params.next)));

  if (viewer.kind === "guest") {
    return redirect({
      href: { pathname: "/sign-in", query: { next: "/location" } },
      locale,
    });
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("status, location_country")
    .eq("id", viewer.id)
    .maybeSingle();
  if (profile && !needsLocation(profile.status, profile.location_country)) {
    return redirect({ href: next, locale });
  }

  const [t, messages] = await Promise.all([
    getTranslations("location.step"),
    getMessages(),
  ]);

  return (
    <AuthCard title={t("heading")} subtitle={t("subheading")}>
      <SheetCacheReset />
      <IntlClientProvider
        messages={{ auth: messages.auth, location: messages.location }}
      >
        <div className="flex flex-col gap-5">
          {viewer.email ? (
            <p className="text-center text-sm break-all text-auth-ink-muted">
              {t("signedInAs", { email: viewer.email })}
            </p>
          ) : null}
          <LocationStepForm next={next} />
        </div>
      </IntlClientProvider>
      <form action={signOut} className="mt-1 flex justify-center">
        <input type="hidden" name="locale" value={locale} />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-lg px-1 text-center text-base font-bold text-auth-link underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-auth-ring focus-visible:outline-none"
        >
          {t("signOut")}
        </button>
      </form>
    </AuthCard>
  );
}
