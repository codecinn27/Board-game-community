import { connection } from "next/server";
import { getMessages, getTranslations } from "next-intl/server";
import { SheetCacheReset } from "@/components/game-sheet/sheet-cache-reset";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { Link } from "@/i18n/navigation";
import { hasInvitePass } from "@/lib/auth/invite-cookie";
import { safeNext } from "@/lib/auth/safe-next";
import { VIA_GOOGLE } from "@/lib/auth/via-google";
import { getInviteSetting } from "@/lib/supabase/community";
import { requireEnv } from "@/lib/supabase/env";
import { AuthCard, AuthFooter } from "./auth-scene";
import { Notice } from "./form-parts";
import { GoogleButton } from "./google-button";
import { InviteForm } from "./invite-form";
import { RegisterForm } from "./register-form";
import { SignInForm } from "./sign-in-form";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const NOTICES = ["link", "googleInvite"] as const;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The sign in page body. It reads `searchParams` and the invite cookie, so it
 * runs under Suspense and the page around it stays prerendered (Cache
 * Components, spec 0010).
 */
export async function SignInContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const register = first(params.mode) === "register";
  const next = safeNext(first(params.next));
  const noticeKey = NOTICES.find((key) => key === first(params.error));

  const [t, messages] = await Promise.all([
    getTranslations("auth"),
    getMessages(),
  ]);
  const siteKey = requireEnv(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  );

  // The setting and the pass are read here, on the server, so the register
  // form is never sent to a browser that may not join (spec 0016).
  let setting = null;
  if (register) {
    await connection();
    setting = await getInviteSetting();
  }
  const unavailable = setting?.state === "unknown";
  const hasPass =
    setting?.state === "code" && (await hasInvitePass(setting.code));
  // Open joining needs no code; otherwise only a pass opens the form.
  const canRegister = setting?.state === "open" || hasPass;

  // No client ID turns Google sign in off. It never shows on the invite step.
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const showGoogle = !register || canRegister;
  // A person who started with Google stays on that path after the code (AC-15).
  const viaGoogle = first(params.via) === VIA_GOOGLE;
  const googleOnly = hasPass && viaGoogle && Boolean(googleClientId);

  // The footer switch keeps the return page (AC-17).
  const query = (mode?: "register") => ({
    ...(mode ? { mode } : {}),
    ...(next === "/" ? {} : { next }),
  });

  const copy = !register
    ? { title: t("signIn.heading"), subtitle: t("signIn.subheading") }
    : googleOnly
      ? {
          title: t("register.googleHeading"),
          subtitle: t("register.googleSubheading"),
        }
      : canRegister
        ? { title: t("register.heading"), subtitle: t("register.subheading") }
        : {
            title: t("invite.heading"),
            subtitle: unavailable ? "" : t("invite.body"),
          };

  return (
    <AuthCard title={copy.title} subtitle={copy.subtitle}>
      <SheetCacheReset />
      <IntlClientProvider
        messages={{ auth: messages.auth, location: messages.location }}
      >
        <div className="flex flex-col gap-5">
          {noticeKey ? <Notice message={t(`errors.${noticeKey}`)} /> : null}
          {!register ? (
            <SignInForm siteKey={siteKey} next={next} />
          ) : unavailable ? (
            <Notice message={t("errors.inviteUnavailable")} />
          ) : !canRegister ? (
            <InviteForm siteKey={siteKey} next={next} viaGoogle={viaGoogle} />
          ) : googleOnly ? null : (
            <RegisterForm siteKey={siteKey} next={next} />
          )}
          {googleClientId && showGoogle ? (
            // A new key per mode and return page, so nothing goes stale.
            <GoogleButton
              key={`${register}:${next}:${viaGoogle}`}
              clientId={googleClientId}
              next={next}
              divider={!googleOnly}
            />
          ) : null}
          {googleOnly ? (
            // Always there, so a blocked Google script is never a dead end.
            <Link
              href={{ pathname: "/sign-in", query: query("register") }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg px-1 text-center text-sm font-bold text-auth-link underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-auth-ring focus-visible:outline-none"
            >
              {t("register.useEmail")}
            </Link>
          ) : null}
        </div>
      </IntlClientProvider>
      {register ? (
        <AuthFooter
          prompt={t("switch.toSignInPrompt")}
          label={t("switch.toSignIn")}
          href={{ pathname: "/sign-in", query: query() }}
        />
      ) : (
        <AuthFooter
          prompt={t("switch.toRegisterPrompt")}
          label={t("switch.toRegister")}
          href={{ pathname: "/sign-in", query: query("register") }}
        />
      )}
    </AuthCard>
  );
}
