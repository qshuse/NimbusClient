import type { ApiResponse, FileObject, FileRef, MultipartSession, PagedResponse, UploadConfig } from "./types";

const BASE = "/api/nimbus/files";

export class NimbusError extends Error {
  constructor(public code: string, message: string, public status: number) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !body || body.error) {
    throw new NimbusError(body?.error?.code ?? `HTTP_${res.status}`, body?.error?.message ?? res.statusText, res.status);
  }
  return body.metadata as T;
}

const json = (data: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

/** XHR để theo dõi tiến độ upload (fetch chưa hỗ trợ upload progress). */
function sendForm<T>(method: string, url: string, form: FormData, onProgress?: (loaded: number) => void, signal?: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => onProgress?.(e.loaded);
    xhr.onload = () => {
      const body = xhr.response as ApiResponse<T> | null;
      if (xhr.status >= 200 && xhr.status < 300 && body && !body.error) resolve(body.metadata as T);
      else reject(new NimbusError(body?.error?.code ?? `HTTP_${xhr.status}`, body?.error?.message ?? "Upload thất bại", xhr.status));
    };
    xhr.onerror = () => reject(new NimbusError("ERR_NETWORK", "Lỗi mạng khi upload", 0));
    xhr.onabort = () => reject(new NimbusError("ERR_ABORTED", "Đã huỷ", 0));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

export const nimbus = {
  getUploadConfig: () => request<UploadConfig>(`${BASE}/upload-config`),

  search: async (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]),
    );
    const res = await fetch(`${BASE}?${qs}`);
    const body = (await res.json()) as PagedResponse<FileObject>;
    if (!res.ok || body.error) throw new NimbusError(body.error?.code ?? "ERR", body.error?.message ?? res.statusText, res.status);
    return body;
  },

  remove: (id: string) => request<boolean>(`${BASE}/${id}`, { method: "DELETE" }),

  downloadUrl: (id: string) => `${BASE}/${id}/download`,

  /** Upload thường: 1 request multipart/form-data. */
  uploadDirect: async (file: File, ref: FileRef, onProgress?: (loaded: number) => void, signal?: AbortSignal) => {
    const form = new FormData();
    form.append("Files", file);
    if (ref.refName && ref.refKey) {
      form.append("RefName", ref.refName);
      form.append("RefKey", ref.refKey);
    }
    const result = await sendForm<FileObject[]>("POST", `${BASE}/upload`, form, onProgress, signal);
    return result[0];
  },

  /**
   * Multipart: initiate -> upload các part (song song `concurrency`) -> complete.
   * Lỗi hoặc huỷ thì gọi abort để MinIO xoá các part đã upload.
   */
  uploadMultipart: async (
    file: File,
    ref: FileRef,
    onProgress?: (loaded: number, info: { done: number; total: number }) => void,
    signal?: AbortSignal,
    concurrency = 3,
  ) => {
    const session = await request<MultipartSession>(
      `${BASE}/multipart/initiate`,
      json({ fileName: file.name, contentType: file.type || null, size: file.size, ...ref }),
    );
    const { fileId, partSize, totalParts } = session;
    const loadedByPart = new Map<number, number>();
    let done = 0;
    const report = () => {
      let loaded = 0;
      loadedByPart.forEach((v) => (loaded += v));
      onProgress?.(loaded, { done, total: totalParts });
    };

    try {
      let next = 1;
      const workers = Array.from({ length: Math.min(concurrency, totalParts) }, async () => {
        while (next <= totalParts) {
          if (signal?.aborted) throw new NimbusError("ERR_ABORTED", "Đã huỷ", 0);
          const partNumber = next++;
          const chunk = file.slice((partNumber - 1) * partSize, partNumber * partSize);
          const form = new FormData();
          form.append("Chunk", chunk, `${file.name}.part${partNumber}`);
          await sendForm(
            "PUT",
            `${BASE}/multipart/${fileId}/parts/${partNumber}`,
            form,
            (loaded) => {
              loadedByPart.set(partNumber, Math.min(loaded, chunk.size));
              report();
            },
            signal,
          );
          loadedByPart.set(partNumber, chunk.size);
          done++;
          report();
        }
      });
      await Promise.all(workers);
      return await request<FileObject>(`${BASE}/multipart/${fileId}/complete`, json({}));
    } catch (error) {
      await fetch(`${BASE}/multipart/${fileId}`, { method: "DELETE" }).catch(() => undefined);
      throw error;
    }
  },
};
