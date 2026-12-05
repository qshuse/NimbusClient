"use client";

import { FormEvent, useState } from "react";
import { authService, type UserSession } from "@/lib/services";
import { Button, Card, ErrorBox, Input, Label } from "./ui";

export function LoginForm({ onLogin }: { onLogin: (session: Session) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      onLogin(await authService.login(username, password));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center px-4"><Card className="w-full max-w-md" title={<div><span className="text-lg">Nimbus</span><p className="mt-1 text-xs font-normal text-muted-foreground">Đăng nhập vào không gian làm việc</p></div>}><form onSubmit={submit} className="space-y-4"><label><Label>Tên đăng nhập</Label><Input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required /></label><label><Label>Mật khẩu</Label><Input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>{error && <ErrorBox>{error}</ErrorBox>}<Button className="w-full" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</Button></form></Card></main>;
}

export type Session = UserSession;
