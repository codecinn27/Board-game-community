import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { signOut, updatePassword } from "@/app/[locale]/me/actions";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { Link, redirect } from "@/i18n/navigation";
import { isAdminRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";
import { formatLocation } from "@/lib/location/format";
import { isStateKey } from "@/lib/location/states";
import { getUsername } from "@/lib/supabase/usernames";
import { LocationForm } from "@/components/location/location-form";
import { AuthHeading } from "./auth-layout";
import { DisplayNameForm } from "./display-name-form";
import { PasswordForm } from "./password-form";
import { SignOutButton } from "./sign-out-button";

/**
 * The `/me` body. It reads the session, so it runs under Suspense. A guest is
 * normally sent to sign in by `proxy.ts`; the redirect here is the backstop.
 */
export async function MeContent() {
  const [viewer, locale] = await Promise.all([getViewer(), getLocale()]);
  if (viewer.kind === "guest") {
    return redirect({
      href: { pathname: "/sign-in", query: { next: "/me" } },
      locale,
    });
  }

  const supabase = await createClient();
  const [
    t,
    tLocation,
    tStates,
    messages,
    { data: profile },
    { data: userData },
    username,
  ] = await Promise.all([
    getTranslations("auth.me"),
    getTranslations("location.me"),
    getTranslations("location.states"),
    getMessages(),
    supabase
      .from("profiles")
      .select("display_name, status, location_country, location_state")
      .eq("id", viewer.id)
      .maybeSingle(),
    supabase.auth.getUser(),
    getUsername(viewer.id),
  ]);

  const displayName = profile?.display_name ?? "";
  const disabled = profile?.status === "disabled";
  const locationCountry = profile?.location_country ?? null;
  const locationState = profile?.location_state ?? null;
  const placeText = formatLocation(
    { country: locationCountry, state: locationState },
    locale,
    locationState && isStateKey(locationState)
      ? tStates(locationState)
      : undefined,
  );
  // A Google only member has no password and no username sign in (spec 0015).
  const hasPassword =
    userData.user?.identities?.some(({ provider }) => provider === "email") ??
    false;

  return (
    <IntlClientProvider
      messages={{ auth: messages.auth, location: messages.location }}
    >
      <AuthHeading title={t("heading")} />
      {disabled ? (
        <p
          role="status"
          className="rounded-lg border bg-secondary px-3 py-2 text-sm text-secondary-foreground"
        >
          {t("disabled")}
        </p>
      ) : null}

      <dl className="flex flex-col gap-1">
        <dt className="text-sm text-muted-foreground">{t("email")}</dt>
        <dd className="break-all">{viewer.email ?? ""}</dd>
      </dl>

      {hasPassword ? (
        <dl className="flex flex-col gap-1">
          <dt className="text-sm text-muted-foreground">{t("username")}</dt>
          <dd className="break-all">{username}</dd>
          <dd className="text-sm text-muted-foreground">
            {t("displayNameNote")}
          </dd>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">{t("displayNameNote")}</p>
      )}

      {disabled ? (
        <p className="text-lg font-semibold">{displayName}</p>
      ) : (
        <DisplayNameForm current={displayName} />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{tLocation("heading")}</h2>
        <p className="text-sm text-muted-foreground">{tLocation("note")}</p>
        {disabled ? (
          placeText ? (
            <p className="font-medium">{placeText}</p>
          ) : null
        ) : (
          <LocationForm
            currentCountry={locationCountry}
            currentState={locationState}
          />
        )}
      </section>

      {hasPassword ? (
        !disabled && (
          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">{t("passwordHeading")}</h2>
            <PasswordForm action={updatePassword} variant="me" />
          </section>
        )
      ) : (
        <p className="text-sm text-muted-foreground">{t("googleNote")}</p>
      )}

      {isAdminRole(viewer.role) && viewer.status === "active" ? (
        <Link
          href="/admin/community"
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("community")}
        </Link>
      ) : null}

      <Link
        href="/privacy"
        className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("privacy")}
      </Link>

      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <SignOutButton />
      </form>
    </IntlClientProvider>
  );
}
