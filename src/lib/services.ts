import { ApiClient, ApiClientError } from "./api-client";
import { permissionService } from "./permissions";
import type {
  ChatQueryMode, FileObject, FileRef, MultipartSession, PagedResponse, RagDocumentsResponse,
  RagReference, UploadConfig,
} from "./types";

export interface UserSession {
  userId: string;
  username: string;
  permissions: string[];
}

export interface ManagedUser {
  id: string;
  username: string;
  isActive: boolean;
  roles: string[];
}

export interface ManagedRole {
  id: string;
  name: string;
  permissions: string[];
}

export interface PermissionGrant {
  function: string;
  action: string;
}

export interface PermissionCatalogItem extends PermissionGrant {
  key: string;
}

export class AuthService extends ApiClient {
  constructor() { super("/api/auth"); }

  async login(username: string, password: string) {
    await this.post<UserSession>("/login", { username, password });
    try {
      return await this.get<UserSession>("/session");
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        throw new ApiClientError("Trình duyệt chưa lưu được phiên đăng nhập. Hãy kiểm tra địa chỉ HTTPS và cài đặt cookie.", 401);
      }
      throw error;
    }
  }

  async session(): Promise<UserSession | null> {
    try { return await this.request<UserSession>("/session"); }
    catch { return null; }
  }

  logout() { return this.delete<boolean>("/session"); }
}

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

  downloadUrl(fileId: string) { return `/api/nimbus/files/${encodeURIComponent(fileId)}/download`; }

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
          if (signal?.aborted) throw new Error("Đã huỷ");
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

export class AccessManagementService extends ApiClient {
  constructor() { super("/api/nimbus"); }

  users() { return this.get<ManagedUser[]>("/users"); }
  createUser(input: { username: string; password: string; roleIds: string[] }) { return this.post<ManagedUser>("/users", input); }
  replaceUserRoles(userId: string, roleIds: string[]) { return this.put<ManagedUser>(`/users/${encodeURIComponent(userId)}/roles`, { roleIds }); }
  roles() { return this.get<ManagedRole[]>("/roles"); }
  permissionCatalog() { return this.get<PermissionCatalogItem[]>("/roles/permission-catalog"); }
  createRole(name: string, permissions: PermissionGrant[]) { return this.post<ManagedRole>("/roles", { name, permissions }); }
  replaceRolePermissions(roleId: string, permissions: PermissionGrant[]) {
    return this.put<ManagedRole>(`/roles/${encodeURIComponent(roleId)}/permissions`, { permissions });
  }
}

export interface RagStreamHandlers {
  onReferences?: (references: RagReference[]) => void;
  onChunk: (text: string) => void;
}

export class RagService extends ApiClient {
  constructor() { super("/api/rag"); }

  health() { return this.get<{ status: string; configuration?: Record<string, unknown> }>("/health"); }

  documents(page = 1, pageSize = 50) {
    return this.post<RagDocumentsResponse>("/documents/paginated", {
      page, page_size: pageSize, sort_field: "updated_at", sort_direction: "desc",
    });
  }

  reprocessFailed() { return this.post<{ status: string; message: string }>("/documents/reprocess_failed"); }

  async queryStream(query: string, mode: ChatQueryMode, handlers: RagStreamHandlers, signal?: AbortSignal) {
    const response = await this.response("/query/stream", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, mode, stream: true, include_references: mode !== "bypass" }), signal,
    });
    if (!response.body) throw new Error("LightRAG không trả về nội dung stream");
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

  private handleStreamLine(line: string, handlers: RagStreamHandlers) {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.error) throw new Error(event.error);
    if (event.references) handlers.onReferences?.(event.references);
    if (typeof event.response === "string") handlers.onChunk(event.response);
  }
}

export const authService = new AuthService();
export const fileService = new FileService();
export const accessManagementService = new AccessManagementService();
export const ragService = new RagService();
