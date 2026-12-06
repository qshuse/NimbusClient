"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn, formatDate, splitRagSource } from "@/lib/format";
import { ragService } from "@/lib/services";
import type { ChatQueryMode, RagDocumentsResponse, RagQueryMode, RagReference } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, Select, StatusBadge } from "./ui";

interface Message {
  role: "user" | "assistant";
  content: string;
  references?: RagReference[];
  error?: string;
  streaming?: boolean;
  mode?: ChatQueryMode;
}

const MODES: { value: RagQueryMode; label: string }[] = [
  { value: "mix", label: "mix – graph + vector (khuyên dùng)" },
  { value: "hybrid", label: "hybrid – local + global" },
  { value: "local", label: "local – theo thực thể" },
  { value: "global", label: "global – theo quan hệ" },
  { value: "naive", label: "naive – chỉ vector" },
];

const ACTIVE = new Set(["pending", "processing", "preprocessed"]);

export function RagPanel({ refreshSignal }: { refreshSignal: number }) {
  const [docs, setDocs] = useState<RagDocumentsResponse | null>(null);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    try {
      setDocs(await ragService.documents());
      setDocsError(null);
    } catch (e) {
      setDocsError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs, refreshSignal]);

  // Tự làm mới khi còn tài liệu đang xử lý (hoặc vừa upload xong, chờ worker gửi sang)
  const hasActive = docs?.documents.some((d) => ACTIVE.has(d.status)) ?? false;
  useEffect(() => {
    const id = setInterval(loadDocs, hasActive ? 3000 : 10000);
    return () => clearInterval(id);
  }, [hasActive, loadDocs]);

  async function reprocess() {
    try {
      const res = await ragService.reprocessFailed();
      setNotice(res.message);
      loadDocs();
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  const counts = docs?.status_counts ?? {};

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Card
        title={`Tài liệu trong LightRAG (${docs?.pagination.total_count ?? 0})`}
        actions={
          <>
            {(counts.failed ?? 0) > 0 && (
              <Button variant="secondary" onClick={reprocess}>
                Xử lý lại {counts.failed} lỗi
              </Button>
            )}
            <Button variant="secondary" onClick={loadDocs}>
              Làm mới
            </Button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          {Object.entries(counts)
            .filter(([k, v]) => k !== "all" && v > 0)
            .map(([k, v]) => (
              <StatusBadge key={k} status={k} label={`${k}: ${v}`} />
            ))}
          {hasActive && <Badge tone="blue">tự làm mới mỗi 3s</Badge>}
        </div>
        {notice && <p className="mb-3 text-xs text-zinc-500">{notice}</p>}
        {docsError && <ErrorBox>{docsError}</ErrorBox>}

        <ul className="max-h-[560px] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/70">
          {docs?.documents.map((d) => {
            const { fileId, fileName } = splitRagSource(d.file_path);
            return (
              <li key={d.id} className="py-2.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium" title={d.file_path}>
                    {fileName}
                  </span>
                  <StatusBadge status={d.status} />
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-zinc-500">
                  {fileId && <span className="font-mono">{fileId.slice(0, 8)}…</span>}
                  {d.chunks_count != null && <span>{d.chunks_count} chunk</span>}
                  {d.content_length != null && <span>{d.content_length.toLocaleString("vi-VN")} ký tự</span>}
                  <span>{formatDate(d.updated_at)}</span>
                </div>
                {d.error_msg && <p className="mt-1 line-clamp-2 text-xs text-rose-600" title={d.error_msg}>{d.error_msg}</p>}
              </li>
            );
          })}
          {docs && docs.documents.length === 0 && <li className="py-8 text-center text-sm text-zinc-500">Chưa có tài liệu</li>}
        </ul>
      </Card>

      <Chat />
    </div>
  );
}

function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [chatType, setChatType] = useState<"rag" | "direct">("rag");
  const [ragMode, setRagMode] = useState<RagQueryMode>("mix");
  const mode = chatType === "direct" ? "bypass" : ragMode;
  const [busy, setBusy] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const patchLast = (patch: (m: Message) => Message) =>
    setMessages((prev) => [...prev.slice(0, -1), patch(prev[prev.length - 1])]);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const query = input.trim();
    if (!query || busy) return;
    setInput("");
    setBusy(true);
    setMessages((prev) => [...prev, { role: "user", content: query }, { role: "assistant", content: "", streaming: true, mode }]);

    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      await ragService.queryStream(
        query,
        mode,
        {
          onReferences: (references) => patchLast((m) => ({ ...m, references })),
          onChunk: (text) => patchLast((m) => ({ ...m, content: m.content + text })),
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as Error).name !== "AbortError") patchLast((m) => ({ ...m, error: (err as Error).message }));
    } finally {
      patchLast((m) => ({ ...m, streaming: false }));
      setBusy(false);
      controllerRef.current = null;
    }
  }

  return (
    <Card
      title="Hỏi đáp"
      className="flex flex-col"
      actions={
        <>
          <Select
            aria-label="Chế độ hỏi đáp"
            value={chatType}
            onChange={(e) => setChatType(e.target.value === "direct" ? "direct" : "rag")}
            disabled={busy}
            className="w-auto py-1 text-xs"
          >
            <option value="rag">Hỏi tài liệu (RAG)</option>
            <option value="direct">Chat với DeepSeek</option>
          </Select>
          {chatType === "rag" && (
            <Select
              aria-label="Cách tìm trong tài liệu"
              value={ragMode}
              onChange={(e) => setRagMode(e.target.value as RagQueryMode)}
              disabled={busy}
              className="w-auto py-1 text-xs"
            >
              {MODES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
          )}
          <Button variant="ghost" onClick={() => setMessages([])} disabled={busy || !messages.length}>
            Xoá hội thoại
          </Button>
        </>
      }
    >
      <div className="flex h-[560px] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-zinc-500">
              <p>{chatType === "direct" ? "Đặt câu hỏi chung cho DeepSeek." : "Đặt câu hỏi về tài liệu đã lập chỉ mục."}</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[90%] rounded-2xl px-4 py-2.5 text-sm",
                  m.role === "user" ? "bg-indigo-600 text-white" : "bg-zinc-100 dark:bg-zinc-800",
                )}
              >
                {m.role === "user" ? (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                ) : (
                  <>
                    {m.content ? (
                      <div className="markdown">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      m.streaming && (
                        <p className="animate-pulse text-zinc-500">
                          {m.mode === "bypass" ? "DeepSeek đang trả lời…" : "Đang tìm trong tài liệu…"}
                        </p>
                      )
                    )}
                    {m.error && <p className="mt-1 text-rose-600">{m.error}</p>}
                    {m.references && m.references.length > 0 && (
                      <div className="mt-2 border-t border-zinc-200 pt-2 dark:border-zinc-700">
                        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Nguồn</p>
                        <ul className="space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                          {m.references.map((r) => (
                            <li key={r.reference_id}>
                              [{r.reference_id}] {splitRagSource(r.file_path).fileName}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {m.mode && <p className="mt-1 text-[10px] text-zinc-500">{m.mode === "bypass" ? "DeepSeek" : "RAG"}</p>}
                  </>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={ask} className="mt-3 flex gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={2}
            placeholder="Nhập câu hỏi… (Enter gửi, Shift+Enter xuống dòng)"
            className="flex-1 resize-none rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {busy ? (
            <Button type="button" variant="secondary" onClick={() => controllerRef.current?.abort()}>
              Dừng
            </Button>
          ) : (
            <Button type="submit" disabled={!input.trim()}>
              Gửi
            </Button>
          )}
        </form>
      </div>
    </Card>
  );
}
