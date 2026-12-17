"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { defaultLocale, localeTag, translate, type Locale, type Translate } from "@/lib/i18n";
import { getBrowserLocale, setBrowserLocale, subscribeToLocale } from "@/lib/i18n/preference";

const LanguageContext = createContext<{
  locale: Locale;
  localeTag: string;
  t: Translate;
  setLocale: (locale: Locale) => void;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeToLocale, getBrowserLocale, () => defaultLocale);
  const value = useMemo(() => {
    const t: Translate = (key, params) => translate(locale, key, params);
    return { locale, localeTag: localeTag[locale], t, setLocale: setBrowserLocale };
  }, [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LanguageContext.Provider value={value}>
      <meta name="description" content={value.t("meta.description")} />
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("ERR_LANGUAGE_PROVIDER_MISSING");
  return context;
}
