"use client";

import { useState, type FormEvent } from "react";
import { authService, type UserSession } from "@/lib/services/auth-service";
import type { MessageKey } from "@/lib/i18n";
import { Brand, Icon } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { Button, ErrorBox, Input, Label } from "./ui";

export type Session = UserSession;

export function LoginForm({ onLogin }: { onLogin: (session: Session) => void }) {
  const { t } = useLanguage();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [validation, setValidation] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = !username.trim() ? "validation.username" : !password ? "validation.password" : null;
    setValidation(missing);
    setError(null);
    if (missing) return;
    setBusy(true);
    try {
      onLogin(await authService.login(username, password));
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="signin-surface relative grid min-h-dvh place-items-center px-4 py-8 sm:px-6">
      <div className="absolute top-4 right-4 flex gap-2 sm:top-6 sm:right-6">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="signin-card w-full max-w-[440px] rounded-2xl border bg-card px-6 py-8 sm:p-10">
        <Brand large />
        <div className="mt-8 mb-7">
          <h1 className="text-2xl font-bold tracking-[-.045em] sm:text-[1.75rem]">{t("auth.login")}</h1>
        </div>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="login-username">{t("auth.username")}</Label>
            <Input id="login-username" name="username" autoComplete="username" value={username}
              onChange={(event) => setUsername(event.target.value)} required />
          </div>
          <div>
            <Label htmlFor="login-password">{t("auth.password")}</Label>
            <div className="relative">
              <Input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password"
                className="pr-12" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute inset-y-1 right-1 grid aspect-square place-items-center rounded-md text-muted-foreground hover:bg-muted">
                <Icon name={showPassword ? "eyeOff" : "eye"} className="size-[18px]" />
              </button>
            </div>
          </div>
          {validation && <ErrorBox>{t(validation)}</ErrorBox>}
          {error != null && <ErrorBox error={error} />}
          <Button type="submit" className="mt-2 min-h-11 w-full" disabled={busy}>
            {t(busy ? "auth.loggingIn" : "auth.login")} <Icon name="arrow" className="size-4" />
          </Button>
        </form>
      </div>
    </main>
  );
}
