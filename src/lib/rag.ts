import type { RagDocumentsResponse, RagQueryMode, RagReference } from "./types";

const BASE = "/api/rag";

async function ragFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = body?.detail ?? body?.error?.message ?? res.statusText;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return body as T;
}

const post = (data: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export interface StreamHandlers {
  onReferences?: (refs: RagReference[]) => void;
  onChunk: (text: string) => void;
}

export const rag = {
  health: () => ragFetch<{ status: string; configuration?: Record<string, unknown> }>("health"),

  documents: (page = 1, pageSize = 50) =>
    ragFetch<RagDocumentsResponse>(
      "documents/paginated",
      post({ page, page_size: pageSize, sort_field: "updated_at", sort_direction: "desc" }),
    ),

  reprocessFailed: () => ragFetch<{ status: string; message: string }>("documents/reprocess_failed", { method: "POST" }),

  /** /query/stream trả NDJSON: {"references":[...]}, {"response":"..."}, {"error":"..."} */
  queryStream: async (query: string, mode: RagQueryMode, handlers: StreamHandlers, signal?: AbortSignal) => {
    const res = await fetch(`${BASE}/query/stream`, {
      ...post({ query, mode, stream: true, include_references: true }),
      signal,
    });
    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.detail ? String(body.detail) : `LightRAG lỗi ${res.status}`);
    }

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) handleLine(line, handlers);
    }
    handleLine(buffer, handlers);
  },
};

function handleLine(line: string, handlers: StreamHandlers) {
  if (!line.trim()) return;
  const event = JSON.parse(line);
  if (event.error) throw new Error(event.error);
  if (event.references) handlers.onReferences?.(event.references);
  if (typeof event.response === "string") handlers.onChunk(event.response);
}
