"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Button } from "@/components/ui";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="mx-auto grid min-h-dvh place-items-center px-4">
      <div className="grid justify-items-center gap-4 rounded-xl border bg-card p-6 text-center">
        <LanguageToggle />
        <h1 className="text-xl font-bold">{t("error.request")}</h1>
        <Button type="button" onClick={retry}>{t("common.retry")}</Button>
      </div>
    </main>
  );
}
