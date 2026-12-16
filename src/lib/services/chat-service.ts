import { ApiClient, ApiClientError, errorMessage } from "../api-client";
import type { ChatConversation, ChatMessageRecord, ChatQueryMode, RagReference } from "../types";

export interface ChatStreamHandlers {
  onReferences?: (references: RagReference[]) => void;
  onChunk: (text: string) => void;
}

export class ChatService extends ApiClient {
  constructor() { super("/api/nimbus/chats"); }

  list(page = 1, pageSize = 100) {
    return this.requestPaged<ChatConversation>(`?pageNumber=${page}&pageSize=${pageSize}`);
  }

  create() { return this.post<ChatConversation>("", {}); }

  rename(id: string, title: string) { return this.put<ChatConversation>(`/${encodeURIComponent(id)}`, { title }); }

  remove(id: string) { return this.delete<boolean>(`/${encodeURIComponent(id)}`); }

  messages(id: string) { return this.get<ChatMessageRecord[]>(`/${encodeURIComponent(id)}/messages?pageSize=200`); }

  async sendStream(id: string, query: string, mode: ChatQueryMode, handlers: ChatStreamHandlers, signal?: AbortSignal) {
    const response = await this.response(`/${encodeURIComponent(id)}/messages/stream`, {
      method: "POST",
      json: { query, mode },
      signal,
    });
    if (!response.body) throw new ApiClientError("", 502, "ERR_RAG_STREAM");
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) this.handleStreamLine(line, handlers);
    }
    this.handleStreamLine(buffer, handlers);
  }

  private handleStreamLine(line: string, handlers: ChatStreamHandlers) {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.error) {
      const detail = typeof event.error === "string" ? event.error : errorMessage(event.error, JSON.stringify(event.error));
      throw new ApiClientError(detail, 502, "ERR_RAG_STREAM");
    }
    if (event.references) handlers.onReferences?.(event.references);
    if (typeof event.response === "string") handlers.onChunk(event.response);
  }
}

export const chatService = new ChatService();
