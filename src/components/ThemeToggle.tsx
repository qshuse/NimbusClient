"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/format";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { Icon } from "./Icon";
import { useLanguage } from "./LanguageProvider";

type Theme = "light" | "dark";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const readTheme = (): Theme => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useLanguage();
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = t(next === "dark" ? "theme.dark" : "theme.light");

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch {}
      }}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-md border bg-card text-muted-foreground transition hover:border-border-strong hover:text-primary",
        className,
      )}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} className="size-[18px]" />
    </button>
  );
}
