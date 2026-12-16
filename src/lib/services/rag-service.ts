import { ApiClient } from "../api-client";
import type { RagDocumentsResponse } from "../types";

export class RagService extends ApiClient {
  constructor() { super("/api/rag"); }

  health() { return this.get<{ status: string; configuration?: Record<string, unknown> }>("/health"); }

  documents(page = 1, pageSize = 50) {
    return this.post<RagDocumentsResponse>("/documents/paginated", {
      page, page_size: pageSize, sort_field: "updated_at", sort_direction: "desc",
    });
  }

  reprocessFailed() { return this.post<{ status: string; message: string }>("/documents/reprocess_failed"); }
}

export const ragService = new RagService();
