import { notFound } from "next/navigation";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { Link } from "@/i18n/navigation";
import { siteUrl } from "@/lib/auth/actions-support";
import { isAdminRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { joinLink } from "@/lib/community/join-link";
import {
  MEMBER_MAX_SHOWN,
  MEMBER_PAGE_SIZE,
  parseMemberSearch,
  parseMemberShown,
} from "@/lib/community/params";
import { readInviteCode, readMembers, type Member } from "@/lib/community/read";
import { createClient } from "@/lib/supabase/server";
import { ChangeCodeForm } from "./change-code-form";
import { InviteCodePanel } from "./invite-code-panel";
import { MemberRoleButton } from "./member-role-button";
import { MemberSearch } from "./member-search";

type CommunityLoaderProps = {
  /** Passed down unread: only this component, inside `Suspense`, awaits it. */
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/**
 * The community page body (spec 0016, AC-3, 4, 11). Anyone who is not an active
 * admin or super admin gets the not found page. Never cached.
 */
export async function CommunityLoader({ searchParams }: CommunityLoaderProps) {
  const viewer = await getViewer();
  if (
    viewer.kind !== "member" ||
    !isAdminRole(viewer.role) ||
    viewer.status !== "active"
  ) {
    notFound();
  }
  const isSuperAdmin = viewer.role === "super_admin";

  const params = await searchParams;
  const search = parseMemberSearch(params.q);
  const shown = parseMemberShown(params.shown);
  const [t, messages, locale, supabase] = await Promise.all([
    getTranslations("admin.community"),
    getMessages(),
    getLocale(),
    createClient(),
  ]);

  const [codeRead, memberRead] = await Promise.allSettled([
    readInviteCode(supabase),
    isSuperAdmin ? readMembers(supabase, search, shown) : Promise.resolve(null),
  ]);
  if (codeRead.status === "rejected") console.error(codeRead.reason);
  if (memberRead.status === "rejected") console.error(memberRead.reason);

  const failed = (
    <p role="alert" className="text-destructive">
      {t("error")}
    </p>
  );
  const list = memberRead.status === "fulfilled" ? memberRead.value : null;

  return (
    <IntlClientProvider
      messages={{ admin: { community: messages.admin.community } }}
    >
      <section aria-labelledby="code-heading" className="flex flex-col gap-3">
        <h2 id="code-heading" className="text-lg font-semibold">
          {t("code.heading")}
        </h2>
        {codeRead.status === "rejected" ? (
          failed
        ) : (
          <InviteCodePanel
            code={codeRead.value}
            link={
              codeRead.value === null
                ? null
                : joinLink(siteUrl(), locale, codeRead.value)
            }
          />
        )}
      </section>

      {isSuperAdmin && codeRead.status === "fulfilled" ? (
        <section
          aria-labelledby="change-heading"
          className="flex flex-col gap-3 border-t pt-6"
        >
          <h2 id="change-heading" className="text-lg font-semibold">
            {t("change.heading")}
          </h2>
          <ChangeCodeForm hasCode={codeRead.value !== null} />
        </section>
      ) : null}

      {isSuperAdmin ? (
        <section
          aria-labelledby="members-heading"
          className="flex flex-col gap-3 border-t pt-6"
        >
          <h2 id="members-heading" className="text-lg font-semibold">
            {t("members.heading")}
          </h2>
          <MemberSearch key={search} initial={search} />
          {list === null ? (
            failed
          ) : list.members.length === 0 ? (
            <p className="text-muted-foreground">{t("members.empty")}</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {t("members.count", { count: list.total })}
              </p>
              <ul className="flex flex-col divide-y">
                {list.members.map((member) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    isSelf={member.id === viewer.id}
                  />
                ))}
              </ul>
              {list.total > list.members.length && shown < MEMBER_MAX_SHOWN ? (
                <Link
                  scroll={false}
                  href={{
                    pathname: "/admin/community",
                    query: {
                      ...(search === "" ? {} : { q: search }),
                      shown: String(shown + MEMBER_PAGE_SIZE),
                    },
                  }}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border px-4 font-medium hover:bg-muted"
                >
                  {t("members.showMore")}
                </Link>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </IntlClientProvider>
  );
}

async function MemberRow({
  member,
  isSelf,
}: {
  member: Member;
  isSelf: boolean;
}) {
  const t = await getTranslations("admin.community.members");
  // The super admin's own row has no buttons (AC-12).
  const locked = isSelf || member.role === "super_admin";
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold break-words">{member.displayName}</p>
        <p className="text-sm break-all text-muted-foreground">
          {member.email}
        </p>
        <p className="flex flex-wrap gap-2">
          <Badge variant={member.role === "member" ? "outline" : "default"}>
            {t(`roles.${member.role}`)}
          </Badge>
          {member.disabled ? (
            <Badge variant="destructive">{t("disabled")}</Badge>
          ) : null}
        </p>
      </div>
      {locked ? null : (
        <MemberRoleButton
          memberId={member.id}
          name={member.displayName}
          isAdmin={member.role === "admin"}
          disabled={member.disabled}
        />
      )}
    </li>
  );
}
