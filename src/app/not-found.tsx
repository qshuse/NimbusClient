"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguageToggle";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="mx-auto grid min-h-dvh place-items-center px-4">
      <div className="grid justify-items-center gap-4 rounded-xl border bg-card p-6 text-center">
        <LanguageToggle />
        <h1 className="text-xl font-bold">{t("navigation.notFound")}</h1>
        <Link href="/" className="rounded-md bg-primary px-4 py-2 font-semibold text-white">{t("navigation.home")}</Link>
      </div>
    </main>
  );
}
