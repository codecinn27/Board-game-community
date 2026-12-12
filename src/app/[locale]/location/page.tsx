import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthScene, AuthSkeleton } from "@/components/auth/auth-scene";
import { LocationContent } from "@/components/location/location-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("location.step");
  return {
    title: t("title"),
    robots: { index: false, follow: false },
  };
}

async function Fallback() {
  const t = await getTranslations("location.step");
  return <AuthSkeleton label={t("title")} />;
}

// `searchParams` is passed down unread: only LocationContent awaits it, inside
// Suspense (Cache Components rule).
export default function LocationPage({
  searchParams,
}: PageProps<"/[locale]/location">) {
  return (
    <AuthScene>
      <Suspense fallback={<Fallback />}>
        <LocationContent searchParams={searchParams} />
      </Suspense>
    </AuthScene>
  );
}
