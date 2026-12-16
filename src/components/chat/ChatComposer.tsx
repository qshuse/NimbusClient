"use client";

import type { FormEvent } from "react";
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
  input, chatType, ragMode, busy, loading, showLatest, onInput, onType, onMode, onSubmit, onStop, onLatest,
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
  return (
    <form onSubmit={onSubmit} className="relative shrink-0 bg-card px-2.5 pt-2.5 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-5">
      {showLatest && <Button type="button" variant="secondary" size="icon" className="absolute -top-11 left-1/2 -translate-x-1/2 rounded-full"
        aria-label={t("chat.latest")} title={t("chat.latest")} onClick={onLatest}><Icon name="arrowDown" className="size-4" /></Button>}
      <div className="workspace-panel mx-auto max-w-[54rem] rounded-2xl border bg-surface-sunken p-2 sm:rounded-3xl sm:p-3">
        <textarea aria-label={t("chat.question")} value={input} maxLength={4000} rows={1}
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={t(chatType === "direct" ? "chat.directPlaceholder" : "chat.ragPlaceholder")}
          className="chat-composer-input block min-h-10 w-full resize-none bg-transparent px-2 py-2 outline-none" />
        <div className="flex min-w-0 items-center gap-2">
          <Select aria-label={t("chat.type")} value={chatType} disabled={busy}
            onChange={(event) => onType(event.target.value as ChatType)} className="min-w-0 flex-1 sm:max-w-40">
            <option value="rag">{t("chat.withDocs")}</option>
            <option value="direct">{t("chat.direct")}</option>
          </Select>
          {chatType === "rag" && <Select aria-label={t("chat.searchMode")} value={ragMode} disabled={busy}
            onChange={(event) => onMode(event.target.value as RagQueryMode)} className="min-w-0 flex-1 sm:max-w-48">
            {Object.entries(MODE_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </Select>}
          {busy ? (
            <Button type="button" size="icon" className="ml-auto" aria-label={t("chat.stop")} title={t("chat.stop")} onClick={onStop}>
              <Icon name="stop" className="size-4" />
            </Button>
          ) : (
            <Button type="submit" size="icon" className="ml-auto" aria-label={t("chat.send")} title={t("chat.send")} disabled={!input.trim() || loading}>
              <Icon name="send" className="size-4.5" />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
