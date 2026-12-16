"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { splitRagSource } from "@/lib/format";
import type { ChatQueryMode, RagReference } from "@/lib/types";
import { Icon } from "../Icon";
import { useLanguage } from "../LanguageProvider";
import { Button, ErrorBox } from "../ui";

export interface ConversationMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  references?: RagReference[];
  error?: unknown;
  streaming?: boolean;
  mode?: ChatQueryMode;
  stopped?: boolean;
  failed?: boolean;
}

export function ChatMessage({ message }: { message: ConversationMessage }) {
  const { t } = useLanguage();
  const [copyState, setCopyState] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  if (message.role === "user") {
    return (
      <li className="flex justify-end">
        <p className="max-w-[90%] rounded-2xl rounded-br-md border border-primary-border bg-primary-soft px-4 py-2.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap sm:max-w-[80%] sm:text-base">
          <span className="sr-only">{t("chat.you")}</span>{message.content}
        </p>
      </li>
    );
  }

  return (
    <li className="flex items-start gap-2.5 sm:gap-3.5">
      <span className="brand-mark grid size-9 shrink-0 place-items-center rounded-lg">
        <Icon name="brand" className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5 text-sm leading-relaxed wrap-anywhere sm:text-base">
        <p className="mb-1 text-sm font-bold">{t("meta.title")}</p>
        {message.content && <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div>}
        {!message.content && message.streaming && (
          <p role="status" className="text-muted-foreground">{t(message.mode === "bypass" ? "chat.replying" : "chat.searching")}</p>
        )}
        {message.error != null && <div className="mt-2"><ErrorBox error={message.error} /></div>}
        {message.failed && message.error == null && <p className="mt-2 text-sm text-danger">{t("chat.failed")}</p>}
        {message.references && message.references.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t("chat.references")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {message.references.map((reference) => {
                const { fileName } = splitRagSource(reference.file_path);
                return (
                  <li key={reference.reference_id} title={fileName} className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-xs text-muted-foreground">
                    <span className="shrink-0 font-semibold text-primary">[{reference.reference_id}]</span>
                    <span className="min-w-0 truncate">{fileName}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {!message.streaming && (message.content || message.stopped) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {message.content && <Button type="button" variant="ghost" size="icon" className="size-8"
              title={t("chat.copy")} aria-label={t("chat.copy")} onClick={copy}>
              <Icon name={copyState === "copied" ? "check" : "copy"} className="size-4" />
            </Button>}
            {copyState && <span role="status">{t(copyState === "copied" ? "chat.copied" : "chat.copyFailed")}</span>}
            {message.stopped && <span>{t("chat.stopped")}</span>}
          </div>
        )}
      </div>
    </li>
  );
}
