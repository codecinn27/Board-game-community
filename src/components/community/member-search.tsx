"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";

/** Puts the search words in `?q=`; the server filters (AC-11). */
export function MemberSearch({ initial }: { initial: string }) {
  const t = useTranslations("admin.community.members");
  const router = useRouter();
  const [value, setValue] = useState(initial);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = value.trim();
    router.push(
      { pathname: "/admin/community", query: q === "" ? {} : { q } },
      { scroll: false },
    );
  }

  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label={t("searchLabel")}
        placeholder={t("searchLabel")}
        autoComplete="off"
        maxLength={100}
        className="h-11 min-w-0 flex-1 text-base"
      />
      <Button type="submit" variant="outline" className="h-11 px-4">
        <Search aria-hidden />
        {t("search")}
      </Button>
    </form>
  );
}
