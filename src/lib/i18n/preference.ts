import { defaultLocale, isLocale, type Locale } from ".";

const storageKey = "nimbus-locale";
const changeEvent = "nimbus-language-change";
let sessionLocale: Locale | undefined;

export function getBrowserLocale(): Locale {
  if (sessionLocale) return sessionLocale;
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (isLocale(saved)) return saved;
  } catch {}
  return defaultLocale;
}

export function setBrowserLocale(locale: Locale) {
  sessionLocale = locale;
  try {
    window.localStorage.setItem(storageKey, locale);
  } catch {}
  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeToLocale(callback: () => void) {
  function storageChanged(event: StorageEvent) {
    if (event.key !== storageKey && event.key !== null) return;
    sessionLocale = undefined;
    callback();
  }
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", storageChanged);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener("storage", storageChanged);
  };
}
