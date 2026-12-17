"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { authService } from "@/lib/services/auth-service";
import { permissionService } from "@/lib/permissions";
import { AccessPanel } from "./AccessPanel";
import { FilesPanel } from "./FilesPanel";
import { Brand, Icon, type IconName } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { LoginForm, type Session } from "./LoginForm";
import { RagDocumentsPanel } from "./RagPanel";
import { ChatPanel } from "./chat/ChatPanel";
import { ThemeToggle } from "./ThemeToggle";
import { UploadPanel } from "./UploadPanel";
import { Button, EmptyState, ErrorBox } from "./ui";

type TabId = "overview" | "files" | "indexed" | "knowledge" | "access";
const sidebarPreferenceKey = "nimbus-sidebar";

const tabs: {
  id: TabId;
  label: MessageKey;
  icon: IconName;
}[] = [
  { id: "overview", label: "navigation.overview", icon: "overview" },
  { id: "files", label: "navigation.files", icon: "folder" },
  { id: "indexed", label: "navigation.indexed", icon: "book" },
  { id: "knowledge", label: "navigation.knowledge", icon: "chat" },
  { id: "access", label: "navigation.access", icon: "shield" },
];

export function Console() {
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<TabId>("overview");
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);
  const [sidebarPreference, setSidebarPreference] = useState<"compact" | "expanded" | null>(null);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(true);
  const can = useCallback((permission: string) => permissionService.has(session?.permissions, permission), [session]);
  const filesRead = can("Files:Read");
  const canUpload = can("Files:Upload");
  const canUsers = can("Users:Manage");
  const canRoles = can("Roles:Manage");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(sidebarPreferenceKey);
      if (saved === "compact" || saved === "expanded") setSidebarPreference(saved);
    } catch {}
    authService.session().then(setSession, () => setSession(null)).finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <div className="grid justify-items-center gap-5">
          <Brand />
          <p role="status" className="text-sm text-muted-foreground">{t("auth.checking")}</p>
        </div>
      </main>
    );
  }

  if (!session) return <LoginForm onLogin={(account) => {
    setSession(account);
    setTab("overview");
  }} />;

  const visibleTabs = tabs.filter(({ id }) => {
    switch (id) {
      case "overview": return canUpload || filesRead;
      case "files":
      case "indexed":
      case "knowledge": return filesRead;
      case "access": return canUsers || canRoles;
    }
  });
  const active = visibleTabs.find((item) => item.id === tab) ?? visibleTabs[0];
  const isChat = active?.id === "knowledge";
  const sidebarCompact = sidebarPreference === null ? isChat : sidebarPreference === "compact";
  const sidebarLabel = t(sidebarCompact ? "navigation.expandSidebar" : "navigation.collapseSidebar");
  const mobileNavigationLabel = t(mobileNavigationOpen ? "navigation.hideSidebar" : "navigation.showSidebar");
  const fileActions = { refreshSignal, canDownload: can("Files:Download"), canDelete: can("Files:Delete") };

  function toggleSidebar() {
    const next = sidebarCompact ? "expanded" : "compact";
    setSidebarPreference(next);
    try { localStorage.setItem(sidebarPreferenceKey, next); } catch {}
  }

  async function logout() {
    setLoggingOut(true);
    setSessionError(null);
    try {
      await authService.logout();
      setSession(null);
    } catch (error) {
      setSessionError(error);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className={cn("flex min-h-dvh flex-col bg-background", isChat && "h-dvh min-h-[520px]")}>
      <a href="#workspace" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        {t("navigation.skip")}
      </a>
      <header className="workspace-topbar sticky top-0 z-20 shrink-0 border-b">
        <div className="flex h-14 items-center justify-between gap-2 px-2 sm:h-16 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            {visibleTabs.length > 0 && (
              <>
                <Button type="button" variant="ghost" size="icon" className="size-8! lg:hidden" aria-label={mobileNavigationLabel}
                  title={mobileNavigationLabel} aria-expanded={mobileNavigationOpen} aria-controls="workspace-navigation"
                  onClick={() => setMobileNavigationOpen((open) => !open)}>
                  <Icon name={mobileNavigationOpen ? "close" : "menu"} className="size-4.5" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="hidden! lg:inline-flex!" aria-label={sidebarLabel}
                  title={sidebarLabel} aria-expanded={!sidebarCompact} aria-controls="workspace-navigation" onClick={toggleSidebar}>
                  <Icon name={sidebarCompact ? "sidebarExpand" : "sidebarCollapse"} className="size-5" />
                </Button>
              </>
            )}
            <Brand />
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-5">
            <div className="hidden min-w-0 items-center gap-2 sm:flex">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Icon name="user" className="size-4" />
              </span>
              <span className="hidden max-w-40 truncate text-sm font-semibold sm:block" title={session.username}>{session.username}</span>
            </div>
            <LanguageToggle />
            <ThemeToggle />
            <Button variant="ghost" type="button" disabled={loggingOut} onClick={logout} className="shrink-0 px-2.5 sm:px-4"
              aria-label={t(loggingOut ? "auth.loggingOut" : "auth.logout")}>
              <Icon name="logout" className="size-4" /><span className="hidden sm:inline">{t(loggingOut ? "auth.loggingOut" : "auth.logout")}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className={cn("flex min-h-0 flex-1 flex-col lg:grid", visibleTabs.length === 0 ? "lg:grid-cols-1"
        : sidebarCompact ? "lg:grid-cols-[64px_minmax(0,1fr)]" : "lg:grid-cols-[208px_minmax(0,1fr)]")}>
        {visibleTabs.length > 0 && <aside className={cn("min-w-0 shrink-0 border-b bg-card lg:sticky lg:top-[65px] lg:block lg:h-[calc(100dvh-65px)] lg:overflow-y-auto lg:border-r lg:border-b-0", !mobileNavigationOpen && "hidden")}>
          <div className={cn("px-2 py-2 sm:px-4 lg:pt-5", sidebarCompact && "lg:px-1.5 lg:pt-3")}>
            <nav id="workspace-navigation" aria-label={t("navigation.label")} className="flex flex-wrap gap-1 p-1 sm:gap-2 lg:flex-col lg:gap-1.5">
              {visibleTabs.map((item) => (
                <button key={item.id} type="button" aria-current={active?.id === item.id ? "page" : undefined}
                  onClick={() => setTab(item.id)} title={sidebarCompact ? t(item.label) : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-left text-xs font-semibold transition sm:gap-2 sm:px-3 sm:text-sm lg:min-h-11",
                    sidebarCompact && "lg:justify-center lg:px-1",
                    active?.id === item.id
                      ? "border-primary-border bg-primary-soft text-primary shadow-[inset_3px_0_0_var(--primary)]"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}>
                  <Icon name={item.icon} className="size-4 shrink-0 sm:size-5" />
                  <span className={sidebarCompact ? "lg:sr-only" : undefined}>{t(item.label)}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>}

        <main id="workspace" tabIndex={-1} className={cn("min-w-0", isChat ? "flex min-h-0 flex-1 flex-col" : "p-3 sm:p-5 xl:p-6")}>
          {sessionError != null && <div className="mb-4"><ErrorBox error={sessionError} /></div>}
          {active ? (
            <>
              <h1 className="sr-only">{t(active.label)}</h1>
              {active.id === "overview" && (
                <div className="space-y-5">
                  {canUpload && <UploadPanel onUploaded={() => setRefreshSignal((value) => value + 1)} />}
                  {filesRead && <FilesPanel {...fileActions} />}
                </div>
              )}
              {active.id === "files" && <FilesPanel {...fileActions} />}
              {active.id === "indexed" && <RagDocumentsPanel refreshSignal={refreshSignal} />}
              {active.id === "knowledge" && <ChatPanel />}
              {active.id === "access" && <AccessPanel canUsers={canUsers} canRoles={canRoles} />}
            </>
          ) : (
            <EmptyState icon="shield" title={t("auth.noAccess")} />
          )}
        </main>
      </div>
    </div>
  );
}
