"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chatService } from "@/lib/services/chat-service";
import type { ChatConversation, ChatMessageRecord, ChatQueryMode, RagQueryMode } from "@/lib/types";
import { Icon } from "../Icon";
import { useLanguage } from "../LanguageProvider";
import { Button, ErrorBox } from "../ui";
import { ChatComposer } from "./ChatComposer";
import { ChatHistory } from "./ChatHistory";
import { ChatMessage, type ConversationMessage } from "./ChatMessage";

function toMessage(record: ChatMessageRecord): ConversationMessage {
  return {
    id: record.id,
    role: record.role === "User" ? "user" : "assistant",
    content: record.content,
    references: record.references ?? undefined,
    mode: record.mode,
    stopped: record.status === "Cancelled",
    failed: record.status === "Failed",
  };
}

export function ChatPanel() {
  const { t } = useLanguage();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatType, setChatType] = useState<"rag" | "direct">("rag");
  const [ragMode, setRagMode] = useState<RagQueryMode>("mix");
  const mode = chatType === "direct" ? "bypass" : ragMode;
  const [busy, setBusy] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);
  const [historyError, setHistoryError] = useState<unknown>(null);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<unknown>(null);
  const [showLatest, setShowLatest] = useState(false);
  const [toDelete, setToDelete] = useState<ChatConversation | null>(null);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [deleting, setDeleting] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const followMessages = useRef(true);
  const historyDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const selectRequest = useRef(0);

  const loadConversations = useCallback(async (page = 1) => {
    setHistoryLoading(true);
    try {
      const result = await chatService.list(page);
      setConversations((previous) => {
        if (page === 1) return result.metadata;
        const loaded = new Set(previous.map((conversation) => conversation.id));
        return [...previous, ...result.metadata.filter((conversation) => !loaded.has(conversation.id))];
      });
      setHistoryPage(page);
      setHistoryPages(result.totalPage ?? page);
      setHistoryError(null);
    } catch (e) {
      setHistoryError(e);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeDrawer = (event: MediaQueryListEvent) => { if (event.matches) historyDialog.current?.close(); };
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, []);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation && followMessages.current) conversation.scrollTop = conversation.scrollHeight;
  }, [messages]);

  function jumpToLatest() {
    followMessages.current = true;
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = conversation.scrollHeight;
    setShowLatest(false);
  }

  const patchLast = (patch: (m: ConversationMessage) => ConversationMessage) =>
    setMessages((prev) => [...prev.slice(0, -1), patch(prev[prev.length - 1])]);

  async function selectConversation(id: string) {
    historyDialog.current?.close();
    if (busy || id === activeId) return;
    const request = ++selectRequest.current;
    setActiveId(id);
    setInput("");
    jumpToLatest();
    setMessages([]);
    setMessagesError(null);
    setMessagesLoading(true);
    try {
      const records = await chatService.messages(id);
      if (request === selectRequest.current) setMessages(records.map(toMessage));
    } catch (e) {
      if (request === selectRequest.current) setMessagesError(e);
    } finally {
      if (request === selectRequest.current) setMessagesLoading(false);
    }
  }

  function newChat() {
    historyDialog.current?.close();
    if (busy) return;
    selectRequest.current++;
    setActiveId(null);
    setInput("");
    jumpToLatest();
    setMessages([]);
    setMessagesError(null);
    setMessagesLoading(false);
  }

  async function renameConversation(id: string, title: string) {
    try {
      const updated = await chatService.rename(id, title);
      setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setHistoryError(null);
    } catch (e) {
      setHistoryError(e);
    }
  }

  async function deleteConversation() {
    const target = toDelete;
    if (!target || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await chatService.remove(target.id);
      deleteDialog.current?.close();
      setConversations((prev) => prev.filter((c) => c.id !== target.id));
      if (target.id === activeId) newChat();
      void loadConversations();
    } catch (e) {
      setDeleteError(e);
    } finally {
      setDeleting(false);
    }
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const query = input.trim();
    if (!query || controllerRef.current || messagesLoading) return;
    const sendMode: ChatQueryMode = mode !== "bypass" && Array.from(query).length < 3 ? "bypass" : mode;
    setInput("");
    setBusy(true);
    jumpToLatest();
    setMessagesError(null);
    setMessages((prev) => [...prev, { role: "user", content: query }, { role: "assistant", content: "", streaming: true, mode: sendMode }]);

    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await chatService.create();
        conversationId = created.id;
        selectRequest.current++;
        setActiveId(created.id);
        setConversations((prev) => [created, ...prev]);
      }
      await chatService.sendStream(
        conversationId,
        query,
        sendMode,
        {
          onReferences: (references) => patchLast((m) => ({ ...m, references })),
          onChunk: (text) => patchLast((m) => ({ ...m, content: m.content + text })),
        },
        controller.signal,
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") patchLast((m) => ({ ...m, stopped: true }));
      else patchLast((m) => ({ ...m, error: err }));
    } finally {
      patchLast((m) => ({ ...m, streaming: false }));
      setBusy(false);
      controllerRef.current = null;
      loadConversations();
    }
  }

  const activeTitle = conversations.find((c) => c.id === activeId)?.title || t("chat.untitled");

  const historyProps = {
    conversations,
    activeId,
    loading: historyLoading,
    hasMore: historyPage < historyPages,
    error: historyError,
    disabled: busy,
    onSelect: selectConversation,
    onNew: newChat,
    onMore: () => { void loadConversations(historyPage + 1); },
    onRename: renameConversation,
    onDelete: (conversation: ChatConversation) => {
      setToDelete(conversation);
      setDeleteError(null);
      deleteDialog.current?.showModal();
    },
  };

  return (
    <section className="flex min-h-0 min-w-0 flex-1 bg-card">
      <aside aria-label={t("chat.history")} className="hidden min-h-0 w-60 shrink-0 flex-col border-r bg-muted lg:flex xl:w-72">
        <ChatHistory {...historyProps} />
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex min-h-12 shrink-0 items-center gap-2 border-b px-2.5 sm:min-h-14 sm:px-5">
          <Button variant="ghost" size="icon" type="button" className="size-9 lg:hidden" aria-label={t("chat.history")}
            title={t("chat.history")} aria-haspopup="dialog" onClick={() => historyDialog.current?.showModal()}>
            <Icon name="history" className="size-4.5" />
          </Button>
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base" title={activeTitle}>{activeTitle}</h2>
          <Button variant="ghost" size="icon" type="button" className="size-9 lg:hidden" aria-label={t("chat.new")} title={t("chat.new")}
            onClick={newChat} disabled={busy || (!activeId && !messages.length && !input)}>
            <Icon name="edit" className="size-4.5" />
          </Button>
        </header>

        <div ref={conversationRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          onScroll={(event) => {
            const content = event.currentTarget;
            const nearBottom = content.scrollHeight - content.clientHeight - content.scrollTop < 96;
            followMessages.current = nearBottom;
            setShowLatest(!nearBottom);
          }}>
          <div className="mx-auto flex min-h-full w-full max-w-[54rem] flex-col px-4 py-5 sm:px-7 sm:py-7">
            {messagesError != null && <ErrorBox error={messagesError} />}
            {messagesLoading ? (
              <p role="status" className="my-auto text-center text-sm text-muted-foreground">{t("chat.loadingMessages")}</p>
            ) : messages.length === 0 && messagesError == null && (
              <div className="m-auto flex flex-col items-center gap-4 py-6 text-center sm:py-12">
                <span className="brand-mark grid size-14 place-items-center rounded-2xl">
                  <Icon name="brand" className="size-7" />
                </span>
                <p className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
                  {t(chatType === "direct" ? "chat.emptyDirect" : "chat.emptyRag")}
                </p>
              </div>
            )}
            {messages.length > 0 && (
              <ol role="log" aria-label={t("chat.messages")} aria-busy={busy} className="space-y-5 sm:space-y-7">
                {messages.map((message, index) => <ChatMessage key={message.id ?? index} message={message} />)}
              </ol>
            )}
          </div>
        </div>

        <ChatComposer input={input} chatType={chatType} ragMode={ragMode} busy={busy} loading={messagesLoading} showLatest={showLatest}
          onInput={setInput} onType={setChatType} onMode={setRagMode} onSubmit={ask} onStop={() => controllerRef.current?.abort()}
          onNew={newChat} onLatest={jumpToLatest} />
      </div>

      <dialog ref={historyDialog} aria-label={t("chat.history")}
        className="workspace-dialog fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-dvh w-[min(19rem,90vw)] max-w-none flex-col border-r bg-muted text-foreground shadow-xl open:flex">
        <ChatHistory {...historyProps} onClose={() => historyDialog.current?.close()} />
      </dialog>

      <dialog ref={deleteDialog} aria-labelledby="chat-delete-title" aria-describedby="chat-delete-message"
        className="workspace-dialog fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-xl border bg-card p-4 text-foreground shadow-xl sm:p-5"
        onCancel={(event) => { if (deleting) event.preventDefault(); }} onClose={() => setToDelete(null)}>
        <h2 id="chat-delete-title" className="text-lg font-bold">{t("chat.deleteTitle")}</h2>
        <p id="chat-delete-message" className="mt-2 wrap-anywhere">
          {toDelete && t("chat.deleteConfirm", { title: toDelete.title || t("chat.untitled") })}
        </p>
        {deleteError != null && <div className="mt-3"><ErrorBox error={deleteError} /></div>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" autoFocus disabled={deleting} onClick={() => deleteDialog.current?.close()}>{t("common.cancel")}</Button>
          <Button type="button" variant="danger" disabled={deleting} onClick={deleteConversation}>{t("common.delete")}</Button>
        </div>
      </dialog>
    </section>
  );
}
