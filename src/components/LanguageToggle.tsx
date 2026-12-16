"use client";

import { useLanguage } from "./LanguageProvider";
import { Button } from "./ui";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage();
  const next = locale === "vi" ? "en" : "vi";
  const label = t("language.switch", { language: t(next === "vi" ? "language.vi" : "language.en") });

  return (
    <Button type="button" variant="secondary" size="icon" aria-label={label} title={label} onClick={() => setLocale(next)}>
      {t(locale === "vi" ? "language.viShort" : "language.enShort")}
    </Button>
  );
}
