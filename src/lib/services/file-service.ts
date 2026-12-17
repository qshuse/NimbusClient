import { ApiClient, ApiClientError } from "../api-client";
import type { FileObject, FileRef, MultipartSession, PagedResponse, UploadConfig } from "../types";

export class FileService extends ApiClient {
  constructor() { super("/api/nimbus/files"); }

  getUploadConfig() { return this.get<UploadConfig>("/upload-config"); }

  search(params: Record<string, string | number | undefined>) {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== "").map(([key, value]) => [key, String(value)]),
    );
    return this.requestPaged<FileObject>(`?${query}`) as Promise<PagedResponse<FileObject>>;
  }

  remove(fileId: string) { return this.delete<boolean>(`/${encodeURIComponent(fileId)}`); }

  downloadUrl(fileId: string) { return this.url(`/${encodeURIComponent(fileId)}/download`); }

  async uploadDirect(file: File, ref: FileRef, onProgress?: (loaded: number) => void, signal?: AbortSignal) {
    const form = new FormData();
    form.append("Files", file);
    if (ref.refName && ref.refKey) { form.append("RefName", ref.refName); form.append("RefKey", ref.refKey); }
    const result = await this.upload<FileObject[]>("POST", "/upload", form, onProgress, signal);
    return result[0];
  }

  async uploadMultipart(
    file: File,
    ref: FileRef,
    onProgress?: (loaded: number, info: { done: number; total: number }) => void,
    signal?: AbortSignal,
    concurrency = 3,
  ) {
    const session = await this.post<MultipartSession>("/multipart/initiate", {
      fileName: file.name, contentType: file.type || null, size: file.size, ...ref,
    });
    const { fileId, partSize, totalParts } = session;
    const loadedByPart = new Map<number, number>();
    let done = 0;
    const report = () => {
      let loaded = 0;
      loadedByPart.forEach(value => { loaded += value; });
      onProgress?.(loaded, { done, total: totalParts });
    };

    try {
      let next = 1;
      const workers = Array.from({ length: Math.min(concurrency, totalParts) }, async () => {
        while (next <= totalParts) {
          if (signal?.aborted) throw new ApiClientError("", 0, "ERR_ABORTED");
          const partNumber = next++;
          const chunk = file.slice((partNumber - 1) * partSize, partNumber * partSize);
          const form = new FormData();
          form.append("Chunk", chunk, `${file.name}.part${partNumber}`);
          await this.upload("PUT", `/multipart/${fileId}/parts/${partNumber}`, form, loaded => {
            loadedByPart.set(partNumber, Math.min(loaded, chunk.size)); report();
          }, signal);
          loadedByPart.set(partNumber, chunk.size); done++; report();
        }
      });
      await Promise.all(workers);
      return await this.post<FileObject>(`/multipart/${fileId}/complete`, {});
    } catch (error) {
      await this.delete<boolean>(`/multipart/${fileId}`).catch(() => undefined);
      throw error;
    }
  }
}

export const fileService = new FileService();
