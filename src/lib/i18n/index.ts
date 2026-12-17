import { en } from "./en";
import { vi, type MessageKey } from "./vi";

export type { MessageKey };
export type Locale = "vi" | "en";
export type MessageParams = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: MessageParams) => string;

export const defaultLocale: Locale = "vi";
export const localeTag: Record<Locale, string> = { vi: "vi-VN", en: "en-US" };

const catalogs = { vi, en };

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "vi";
}

export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const text = catalogs[locale][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name];
    if (typeof value === "number") return value.toLocaleString(localeTag[locale]);
    return value ?? placeholder;
  });
}

export function translateRequest(request: Request, key: MessageKey): string {
  const preferred = request.headers.get("Accept-Language")?.split(",").map((entry) => entry.trim().toLowerCase().split(/[-;]/)[0]);
  return translate(preferred?.find(isLocale) ?? defaultLocale, key);
}
