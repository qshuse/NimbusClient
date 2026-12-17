import { ApiClientError } from "../api-client";
import type { MessageKey } from ".";

const codeMessages: Record<string, MessageKey> = {
  ERR_INVALID_CREDENTIALS: "error.invalidCredentials",
  ERR_TOKEN_EXPIRED: "error.expired",
  ERR_FILE_NOT_FOUND: "error.fileNotFound",
  ERR_FILE_EMPTY: "error.fileEmpty",
  ERR_FILE_TOO_LARGE: "error.fileTooLarge",
  ERR_FILE_TYPE_NOT_ALLOWED: "error.fileType",
  ERR_INVALID_UPLOAD_STATE: "error.uploadState",
  ERR_INVALID_PART: "error.invalidPart",
  ERR_UPLOAD_SESSION_NOT_FOUND: "error.uploadSession",
  ERR_STORAGE: "error.storage",
  ERR_ABORTED: "error.aborted",
  ERR_NETWORK: "error.network",
  ERR_UPLOAD: "error.upload",
  ERR_SESSION_COOKIE: "error.cookie",
  ERR_RAG_STREAM: "error.ragStream",
  ERR_UPSTREAM: "error.upstream",
  ERR_LOGIN: "error.login",
  ERR_ACCOUNT_SESSION: "error.session",
  ERR_ROUTE: "error.route",
};

const statusMessages: Record<number, MessageKey> = {
  400: "error.badRequest",
  401: "error.unauthorized",
  403: "error.forbidden",
  404: "error.notFound",
  405: "error.method",
  409: "error.conflict",
  413: "error.payloadTooLarge",
  415: "error.fileType",
  422: "error.badRequest",
  500: "error.server",
  502: "error.upstream",
  503: "error.upstream",
  504: "error.upstream",
};

export function describeError(error: unknown): { key: MessageKey; detail?: string } {
  if (error instanceof ApiClientError) {
    const known = Object.hasOwn(codeMessages, error.code) ? codeMessages[error.code] : undefined;
    return { key: known ?? statusMessages[error.status] ?? "error.request", detail: error.message };
  }
  if (error instanceof Error && error.name === "AbortError") return { key: "error.aborted" };
  return { key: "error.request", detail: error instanceof Error ? error.message : undefined };
}
