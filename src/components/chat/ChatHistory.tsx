"use client";

import { useState } from "react";
import { cn, formatDate } from "@/lib/format";
import type { ChatConversation } from "@/lib/types";
import { Icon } from "../Icon";
import { useLanguage } from "../LanguageProvider";
import { Button, ErrorBox, Input } from "../ui";

interface ChatHistoryProps {
  conversations: ChatConversation[];
  activeId: string | null;
  loading: boolean;
  hasMore: boolean;
  error: unknown;
  disabled: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onMore: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (conversation: ChatConversation) => void;
  onClose?: () => void;
}

export function ChatHistory({
  conversations, activeId, loading, hasMore, error, disabled, onSelect, onNew, onMore, onRename, onDelete, onClose,
}: ChatHistoryProps) {
  const { t, localeTag } = useLanguage();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const term = search.trim().toLocaleLowerCase(localeTag);
  const matches = conversations.filter((item) => (item.title || t("chat.untitled")).toLocaleLowerCase(localeTag).includes(term));
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const groups = [
    { key: "chat.today", items: matches.filter((item) => new Date(item.lastMessageAt).getTime() >= startOfToday) },
    { key: "chat.earlier", items: matches.filter((item) => new Date(item.lastMessageAt).getTime() < startOfToday) },
  ] as const;

  function saveRename(conversation: ChatConversation) {
    const title = draft.trim();
    if (!title || disabled) return;
    setEditingId(null);
    if (title !== conversation.title) void onRename(conversation.id, title);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b px-3.5 pt-3.5 pb-3 lg:px-4">
        <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-bold">
            <Icon name="history" className="size-4 shrink-0 text-primary" /> {t("chat.history")}
          </h2>
          {onClose && <Button size="icon" variant="ghost" type="button" className="size-8" aria-label={t("chat.closeHistory")} onClick={onClose}>
            <Icon name="close" className="size-4" />
          </Button>}
        </div>
        <Button type="button" className="mb-3 w-full justify-start" onClick={onNew} disabled={disabled}>
          <Icon name="edit" className="size-4" /> {t("chat.new")}
        </Button>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label={t("chat.searchHistory")} placeholder={t("chat.searchHistory")} value={search}
            className="min-h-9 py-1.5 pl-9 text-sm" onChange={(event) => { setSearch(event.target.value); setEditingId(null); }} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-3">
        {error != null && <div className="mb-2"><ErrorBox error={error} /></div>}
        {matches.length === 0 && (
          <p role={loading ? "status" : undefined} className="px-2 py-4 text-center text-sm text-muted-foreground">
            {t(loading ? "chat.loadingHistory" : term ? "chat.noHistoryResults" : "chat.noHistory")}
          </p>
        )}
        {groups.map((group) => group.items.length > 0 && (
          <section key={group.key} className="mb-4">
            <h3 className="px-2.5 pb-1 text-xs font-semibold text-muted-foreground">{t(group.key)}</h3>
            <ul className="space-y-0.5">
              {group.items.map((conversation) => {
                const title = conversation.title || t("chat.untitled");
                const selected = conversation.id === activeId;
                return (
                  <li key={conversation.id} className={cn("group relative rounded-lg", selected ? "bg-primary-soft" : "hover:bg-surface-hover")}>
                    {editingId === conversation.id ? (
                      <form className="flex items-center gap-1 p-1.5" onSubmit={(event) => { event.preventDefault(); saveRename(conversation); }}>
                        <Input autoFocus value={draft} aria-label={t("chat.renameLabel")} maxLength={200} required
                          className="min-h-9 min-w-0 px-2 py-1 text-sm" onChange={(event) => setDraft(event.target.value)}
                          onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setEditingId(null); } }} />
                        <Button type="submit" size="icon" variant="ghost" className="size-8" disabled={!draft.trim() || disabled} aria-label={t("chat.saveTitle")}>
                          <Icon name="check" className="size-4" />
                        </Button>
                        <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={t("common.cancel")} onClick={() => setEditingId(null)}>
                          <Icon name="close" className="size-4" />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <button type="button" disabled={disabled} aria-current={selected ? "true" : undefined}
                          title={formatDate(conversation.lastMessageAt, localeTag)}
                          className={cn("flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 pr-16 text-left text-sm disabled:cursor-not-allowed",
                            selected && "font-semibold text-primary")}
                          onClick={() => onSelect(conversation.id)}>
                          <Icon name="chat" className="size-4 shrink-0 opacity-75" />
                          <span className="min-w-0 truncate">{title}</span>
                        </button>
                        <div className="absolute top-1/2 right-1 flex -translate-y-1/2 gap-0.5 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                          <Button type="button" size="icon" variant="ghost" disabled={disabled} title={t("chat.rename")}
                            aria-label={t("chat.renameNamed", { title })} className="size-7" onClick={() => { setDraft(conversation.title); setEditingId(conversation.id); }}>
                            <Icon name="edit" className="size-3.5" />
                          </Button>
                          <Button type="button" size="icon" variant="ghost" disabled={disabled} title={t("common.delete")}
                            aria-label={t("chat.deleteNamed", { title })} className="size-7 hover:text-danger" onClick={() => onDelete(conversation)}>
                            <Icon name="trash" className="size-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {hasMore && <Button type="button" variant="ghost" className="w-full" onClick={onMore} disabled={loading || disabled}>
          {t(loading ? "common.loading" : "chat.loadMore")}
        </Button>}
      </div>
    </div>
  );
}
