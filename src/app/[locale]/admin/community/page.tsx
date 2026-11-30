import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CommunityLoader } from "@/components/community/community-loader";
import { Skeleton } from "@/components/ui/skeleton";
import { getAlternates } from "@/i18n/alternates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.community.meta");
  return {
    title: t("title"),
    alternates: await getAlternates("/admin/community"),
    robots: { index: false },
  };
}

async function Fallback() {
  const t = await getTranslations("admin.community");
  return (
    <div
      aria-busy="true"
      aria-label={t("loading")}
      className="flex flex-col gap-4"
    >
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

// The heading prerenders; the role check and the reads sit under Suspense.
export default async function CommunityPage({
  searchParams,
}: PageProps<"/[locale]/admin/community">) {
  const t = await getTranslations("admin.community");
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-2 md:py-6">
      <h1 className="text-2xl font-semibold md:text-3xl">{t("heading")}</h1>
      <Suspense fallback={<Fallback />}>
        <CommunityLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
