"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/format";
import { nimbus } from "@/lib/nimbus";
import { rag } from "@/lib/rag";
import { AccessPanel } from "./AccessPanel";
import { FilesPanel } from "./FilesPanel";
import { LoginForm, type Session } from "./LoginForm";
import { RagPanel } from "./RagPanel";
import { UploadPanel } from "./UploadPanel";

type TabId = "overview" | "files" | "knowledge" | "access";
type Health = "checking" | "up" | "down";
function useHealth(check: () => Promise<unknown>): Health {
  const [health, setHealth] = useState<Health>("checking");
  useEffect(() => { let alive = true; const run = () => check().then(() => alive && setHealth("up"), () => alive && setHealth("down")); run(); const id = setInterval(run, 30000); return () => { alive = false; clearInterval(id); }; }, [check]);
  return health;
}
function HealthMark({ label, state }: { label: string; state: Health }) {
  return <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground"><i className={cn("size-2 rounded-full", state === "up" ? "bg-emerald-500" : state === "down" ? "bg-rose-500" : "animate-pulse bg-amber-400")} />{label}</span>;
}

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: "overview", label: "Tổng quan", icon: "◫" }, { id: "files", label: "Tài liệu", icon: "▤" },
  { id: "knowledge", label: "Hỏi đáp", icon: "⌕" }, { id: "access", label: "Phân quyền", icon: "♙" },
];

export function Console() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<TabId>("overview");
  const [refreshSignal, setRefreshSignal] = useState(0);
  const can = useCallback((permission: string) => session?.permissions.includes("*:*") === true || session?.permissions.includes(permission) === true, [session]);
  const filesRead = can("Files:Read"); const canUpload = can("Files:Upload");
  const canUsers = can("Users:Manage"); const canRoles = can("Roles:Manage");
  const nimbusHealth = useHealth(useCallback(() => nimbus.getUploadConfig(), []));
  const ragHealth = useHealth(useCallback(() => rag.health(), []));

  useEffect(() => { fetch("/api/auth/session", { cache: "no-store" }).then(async response => { if (!response.ok) return null; return (await response.json()).metadata as Session; }).then(setSession).finally(() => setChecking(false)); }, []);
  useEffect(() => { if (tab === "overview" && !canUpload && filesRead) setTab("files"); else if (tab === "overview" && !canUpload && !filesRead && (canUsers || canRoles)) setTab("access"); }, [tab, canUpload, filesRead, canUsers, canRoles]);
  if (checking) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Đang kiểm tra phiên đăng nhập…</main>;
  if (!session) return <LoginForm onLogin={setSession} />;

  const visibleTabs = tabs.filter(t => t.id === "overview" ? canUpload || filesRead : t.id === "files" ? filesRead : t.id === "knowledge" ? filesRead : canUsers || canRoles);
  async function logout() { await fetch("/api/auth/session", { method: "DELETE" }); setSession(null); }
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur"><div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
      <div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-xl bg-primary text-sm font-bold text-white">N</div><div><p className="text-sm font-semibold tracking-tight">Nimbus</p><p className="text-[11px] text-muted-foreground">Không gian dữ liệu</p></div></div>
      <div className="flex items-center gap-2"><span className="hidden rounded-full bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary sm:inline">{session.username}</span><button onClick={logout} className="rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Đăng xuất</button></div>
    </div></header>
    <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-8">
      <aside className="lg:sticky lg:top-24 lg:h-fit"><p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">Không gian làm việc</p><nav className="flex gap-1 overflow-x-auto lg:flex-col">{visibleTabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={cn("flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition", tab === item.id ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><span className="w-5 text-center text-base">{item.icon}</span>{item.label}</button>)}</nav><div className="mt-8 hidden space-y-2 px-2 lg:block"><p className="mb-3 px-1 text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">Trạng thái hệ thống</p><HealthMark label="Nimbus API" state={nimbusHealth} /><HealthMark label="LightRAG" state={ragHealth} /></div></aside>
      <main className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-1 text-xs font-medium text-primary">WORKSPACE / {tabs.find(t => t.id === tab)?.label.toUpperCase()}</p><h1 className="text-2xl font-semibold tracking-tight">{tab === "overview" ? "Quản lý tài liệu" : tabs.find(t => t.id === tab)?.label}</h1><p className="mt-1 text-sm text-muted-foreground">{tab === "overview" ? "Tải lên, tìm kiếm và khai thác tri thức từ tài liệu." : "Thao tác được giới hạn theo quyền tài khoản của bạn."}</p></div><div className="flex gap-2 lg:hidden"><HealthMark label="API" state={nimbusHealth} /><HealthMark label="RAG" state={ragHealth} /></div></div>
        {tab === "overview" && <div className="space-y-5">{canUpload && <UploadPanel onUploaded={() => setRefreshSignal(n => n + 1)} />}{filesRead && <FilesPanel refreshSignal={refreshSignal} canDownload={can("Files:Download")} canDelete={can("Files:Delete")} />}</div>}
        {tab === "files" && <FilesPanel refreshSignal={refreshSignal} canDownload={can("Files:Download")} canDelete={can("Files:Delete")} />}
        {tab === "knowledge" && <RagPanel refreshSignal={refreshSignal} />}
        {tab === "access" && <AccessPanel canUsers={canUsers} canRoles={canRoles} />}
      </main>
    </div>
  </div>;
}
