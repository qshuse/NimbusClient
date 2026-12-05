export class ApiClientError extends Error {
  constructor(message: string, public readonly status: number, public readonly code = `HTTP_${status}`) {
    super(message);
    this.name = "ApiClientError";
  }
}

type ApiEnvelope<T> = { metadata?: T | null; error?: { code?: string; message?: string } | null };

/** Shared HTTP layer for browser-facing service classes. */
export class ApiClient {
  constructor(private readonly basePath = "") {}

  protected async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(this.url(path), { cache: "no-store", ...init });
    const body = await response.json().catch(() => null) as (ApiEnvelope<T> & Record<string, unknown>) | null;
    if (!response.ok || !body || body.error) {
      throw new ApiClientError(
        body?.error?.message ?? (typeof body?.detail === "string" ? body.detail : response.statusText || "Request failed"),
        response.status,
        body?.error?.code,
      );
    }
    return (Object.hasOwn(body, "metadata") ? body.metadata : body) as T;
  }

  protected get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "GET" });
  }

  protected async requestPaged<T>(path: string, init: RequestInit = {}) {
    const response = await fetch(this.url(path), { cache: "no-store", ...init });
    const body = await response.json().catch(() => null) as (ApiEnvelope<T[]> & { totalCount?: number; totalPage?: number }) | null;
    if (!response.ok || !body || body.error) {
      throw new ApiClientError(body?.error?.message ?? (response.statusText || "Request failed"), response.status, body?.error?.code);
    }
    return { ...body, metadata: body.metadata ?? [] };
  }

  protected post<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) });
  }

  protected put<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  }

  protected delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }

  protected async response(path: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetch(this.url(path), { cache: "no-store", ...init });
    if (!response.ok) {
      const body = await response.clone().json().catch(() => null);
      throw new ApiClientError(body?.detail ?? body?.error?.message ?? response.statusText, response.status, body?.error?.code);
    }
    return response;
  }

  protected upload<T>(method: string, path: string, form: FormData, onProgress?: (loaded: number) => void, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, this.url(path));
      xhr.responseType = "json";
      xhr.upload.onprogress = event => onProgress?.(event.loaded);
      xhr.onload = () => {
        const body = xhr.response as (ApiEnvelope<T> & { detail?: string }) | null;
        if (xhr.status >= 200 && xhr.status < 300 && body && !body.error) resolve(body.metadata as T);
        else reject(new ApiClientError(body?.error?.message ?? body?.detail ?? "Upload failed", xhr.status, body?.error?.code));
      };
      xhr.onerror = () => reject(new ApiClientError("Lỗi mạng khi upload", 0, "ERR_NETWORK"));
      xhr.onabort = () => reject(new ApiClientError("Đã huỷ", 0, "ERR_ABORTED"));
      signal?.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(form);
    });
  }

  private url(path: string) {
    if (path.startsWith("?")) return `${this.basePath}${path}`;
    return `${this.basePath}${path.startsWith("/") ? path : `/${path}`}`;
  }
}
