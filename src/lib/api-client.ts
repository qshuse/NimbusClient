import { getBrowserLocale } from "./i18n/preference";

export class ApiClientError extends Error {
  constructor(message: string, public readonly status: number, public readonly code = `HTTP_${status}`) {
    super(message);
    this.name = "ApiClientError";
  }
}

export function errorMessage(body: unknown, fallback: string): string {
  const b = body as { error?: { message?: string } | null; detail?: unknown } | null;
  if (b?.error?.message) return b.error.message;
  if (typeof b?.detail === "string") return b.detail;
  if (Array.isArray(b?.detail)) {
    const messages = b.detail.map((item) => (item && typeof item === "object" && "msg" in item ? String(item.msg) : String(item)));
    if (messages.length) return messages.join("; ");
  }
  return fallback;
}

type ApiEnvelope<T> = { metadata?: T | null; error?: { code?: string; message?: string } | null };
type ApiRequestInit = RequestInit & { json?: unknown; duplex?: "half" };

export class ApiClient {
  constructor(private readonly basePath: string, private readonly defaultHeaders?: HeadersInit) {}

  async send(path: string, { headers, json, ...init }: ApiRequestInit = {}): Promise<Response> {
    const requestHeaders = this.headers(headers);
    if (json !== undefined) {
      requestHeaders.set("Content-Type", "application/json");
      init.body = JSON.stringify(json);
    }
    try {
      return await fetch(this.url(path), { cache: "no-store", ...init, headers: requestHeaders });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw error;
      throw new ApiClientError(error instanceof Error ? error.message : "", 0, "ERR_NETWORK");
    }
  }

  protected async request<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
    const body = await this.readJson<T>(path, init);
    return (Object.hasOwn(body, "metadata") ? body.metadata : body) as T;
  }

  protected get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "GET" });
  }

  protected async requestPaged<T>(path: string) {
    const body = await this.readJson<T[]>(path);
    return { ...body, metadata: body.metadata ?? [] };
  }

  protected post<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>(path, { method: "POST", json: data });
  }

  protected put<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, { method: "PUT", json: data });
  }

  protected delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }

  protected async response(path: string, init: ApiRequestInit = {}): Promise<Response> {
    const response = await this.send(path, init);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new ApiClientError(errorMessage(body, ""), response.status, body?.error?.code);
    }
    return response;
  }

  private async readJson<T>(path: string, init: ApiRequestInit = {}) {
    const response = await this.send(path, init);
    const body = await response.json().catch(() => null) as (ApiEnvelope<T> & { totalCount?: number; totalPage?: number }) | null;
    if (!response.ok || !body || body.error) {
      throw new ApiClientError(errorMessage(body, ""), response.status, body?.error?.code);
    }
    return body;
  }

  protected upload<T>(method: string, path: string, form: FormData, onProgress?: (loaded: number) => void, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      const abortError = () => new ApiClientError("", 0, "ERR_ABORTED");
      if (signal?.aborted) return reject(abortError());

      const xhr = new XMLHttpRequest();
      xhr.open(method, this.url(path));
      const headers = this.headers();
      headers.delete("Content-Type");
      headers.forEach((value, name) => xhr.setRequestHeader(name, value));
      xhr.responseType = "json";
      xhr.upload.onprogress = event => onProgress?.(event.loaded);
      xhr.onload = () => {
        const body = xhr.response as (ApiEnvelope<T> & { detail?: string }) | null;
        if (xhr.status >= 200 && xhr.status < 300 && body && !body.error) resolve(body.metadata as T);
        else reject(new ApiClientError(errorMessage(body, ""), xhr.status, body?.error?.code ?? (xhr.status < 300 ? "ERR_UPLOAD" : undefined)));
      };
      xhr.onerror = () => reject(new ApiClientError("", 0, "ERR_NETWORK"));
      xhr.onabort = () => reject(abortError());
      const abort = () => xhr.abort();
      xhr.onloadend = () => signal?.removeEventListener("abort", abort);
      signal?.addEventListener("abort", abort, { once: true });
      xhr.send(form);
    });
  }

  url(path: string) {
    const base = this.basePath.replace(/\/+$/, "");
    if (!path || path.startsWith("?")) return `${base}${path}`;
    return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  }

  private headers(overrides?: HeadersInit) {
    const headers = new Headers(this.defaultHeaders);
    new Headers(overrides).forEach((value, name) => headers.set(name, value));
    if (typeof window !== "undefined" && !headers.has("Accept-Language")) headers.set("Accept-Language", getBrowserLocale());
    return headers;
  }
}
