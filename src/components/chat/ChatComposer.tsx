"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { MessageKey } from "@/lib/i18n";
import type { RagQueryMode } from "@/lib/types";
import { Icon } from "../Icon";
import { useLanguage } from "../LanguageProvider";
import { Button, Select } from "../ui";

type ChatType = "rag" | "direct";

const MODE_LABELS: Record<RagQueryMode, MessageKey> = {
  mix: "chat.mode.auto", local: "chat.mode.local", global: "chat.mode.global",
  hybrid: "chat.mode.hybrid", naive: "chat.mode.naive",
};

export function ChatComposer({
  input, chatType, ragMode, busy, loading, showLatest, onInput, onType, onMode, onSubmit, onStop, onNew, onLatest,
}: {
  input: string;
  chatType: ChatType;
  ragMode: RagQueryMode;
  busy: boolean;
  loading: boolean;
  showLatest: boolean;
  onInput: (value: string) => void;
  onType: (value: ChatType) => void;
  onMode: (value: RagQueryMode) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
  onNew: () => void;
  onLatest: () => void;
}) {
  const { t } = useLanguage();
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsId = useId();
  const tools = useRef<HTMLDivElement>(null);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const inputField = useRef<HTMLTextAreaElement>(null);
  const showTools = toolsOpen && !busy;

  useEffect(() => {
    if (!showTools) return;
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !tools.current?.contains(event.target)) setToolsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [showTools]);

  return (
    <form onSubmit={(event) => { setToolsOpen(false); onSubmit(event); }}
      className="relative shrink-0 bg-card px-2.5 pt-2.5 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-5">
      {showLatest && (
        <Button type="button" variant="secondary" size="icon" className="absolute -top-11 left-1/2 z-10 -translate-x-1/2 rounded-full! shadow-sm"
          aria-label={t("chat.latest")} title={t("chat.latest")} onClick={onLatest}>
          <Icon name="arrowDown" className="size-4" />
        </Button>
      )}
      <div className="workspace-panel mx-auto flex min-h-14 max-w-[54rem] items-end gap-1 rounded-[1.875rem] border bg-surface-sunken p-1.5 transition focus-within:border-primary-border focus-within:ring-2 focus-within:ring-primary/15 sm:min-h-16 sm:gap-2 sm:px-2.5 sm:py-2">
        <div ref={tools} className="relative shrink-0 self-end"
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setToolsOpen(false); }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && showTools) {
              event.preventDefault();
              setToolsOpen(false);
              toolsButton.current?.focus();
            }
          }}>
          <Button ref={toolsButton} type="button" variant="ghost" size="icon" className="size-9 rounded-full! sm:size-11"
            aria-label={t("chat.composerTools")} title={t("chat.composerTools")} aria-expanded={showTools} aria-controls={showTools ? toolsId : undefined}
            disabled={busy} onClick={() => setToolsOpen((open) => !open)}>
            <Icon name="plus" className="size-4.5 sm:size-5" />
          </Button>
          {showTools && (
            <div id={toolsId} className="workspace-panel absolute bottom-full left-0 z-20 mb-2 grid w-[min(17.5rem,calc(100vw-2rem))] gap-2 rounded-xl border bg-card p-2.5">
              <Button type="button" variant="ghost" className="w-full justify-start px-2.5 text-left"
                onClick={() => { setToolsOpen(false); onNew(); inputField.current?.focus(); }}>
                <Icon name="edit" className="size-4 shrink-0" /> {t("chat.new")}
              </Button>
              {chatType === "rag" && (
                <label className="grid min-w-0 gap-1.5 border-t px-1 pt-2 text-sm font-semibold text-muted-foreground">
                  {t("chat.searchMode")}
                  <Select value={ragMode} onChange={(event) => onMode(event.target.value as RagQueryMode)}>
                    {Object.entries(MODE_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                  </Select>
                </label>
              )}
            </div>
          )}
        </div>

        <textarea ref={inputField} aria-label={t("chat.question")} value={input} maxLength={4000} rows={1}
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={t(chatType === "direct" ? "chat.directPlaceholder" : "chat.ragPlaceholder")}
          className="chat-composer-input block min-h-10 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-0.5 py-2 text-base leading-6 outline-none placeholder:text-muted-foreground placeholder-shown:h-10 placeholder-shown:overflow-hidden placeholder-shown:text-ellipsis placeholder-shown:whitespace-nowrap focus-visible:outline-none sm:min-h-11 sm:px-1.5 sm:py-2.5 sm:placeholder-shown:h-11" />

        <div className="relative mb-0.5 shrink-0 sm:mb-0">
          <select aria-label={t("chat.type")} title={t(chatType === "rag" ? "chat.withDocs" : "chat.direct")}
            value={chatType} disabled={busy} onFocus={() => setToolsOpen(false)} onChange={(event) => onType(event.target.value as ChatType)}
            className="h-9 w-[6.25rem] cursor-pointer appearance-none truncate rounded-full border-none bg-transparent pr-5 pl-1.5 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground sm:h-11 sm:w-28 sm:pr-6 sm:pl-2.5">
            <option value="rag">{t("chat.composerDocuments")}</option>
            <option value="direct">{t("chat.composerDirect")}</option>
          </select>
          <Icon name="chevron" className="pointer-events-none absolute top-1/2 right-1.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>

        {busy ? (
          <Button type="button" size="icon" className="size-10 rounded-full! sm:size-11" aria-label={t("chat.stop")} title={t("chat.stop")} onClick={onStop}>
            <Icon name="stop" className="size-4.5" />
          </Button>
        ) : (
          <Button type="submit" size="icon" className="size-10 rounded-full! sm:size-11" aria-label={t("chat.send")} title={t("chat.send")}
            disabled={!input.trim() || loading}>
            <Icon name="arrowUp" className="size-4.5" />
          </Button>
        )}
      </div>
    </form>
  );
}
