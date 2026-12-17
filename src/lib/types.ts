export interface ApiError {
  code: string;
  message: string;
  unit?: string | null;
}

export interface ApiResponse<T> {
  statusCode: number;
  metadata: T | null;
  error: ApiError | null;
}

export interface PagedResponse<T> extends ApiResponse<T[]> {
  totalCount: number;
  totalPage: number;
}

export type FileStatus = "Uploading" | "Completed" | "Aborted";
export type UploadType = "Direct" | "Multipart";

export interface FileObject {
  id: string;
  fileName: string;
  extension: string;
  contentType: string;
  size: number;
  status: FileStatus;
  uploadType: UploadType;
  refName: string | null;
  refKey: string | null;
  eTag: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface UploadConfig {
  multipartThresholdBytes: number;
  maxDirectUploadBytes: number;
  maxMultipartUploadBytes: number;
  partSizeBytes: number;
  maxParts: number;
  presignedUrlExpiryMinutes: number;
  allowedExtensions: string[];
}

export interface MultipartSession {
  fileId: string;
  uploadId: string;
  partSize: number;
  totalParts: number;
}

export interface FileRef {
  refName?: string;
  refKey?: string;
}

export type RagDocStatus = "pending" | "processing" | "preprocessed" | "processed" | "failed";

export interface RagDocument {
  id: string;
  file_path: string;
  status: RagDocStatus;
  content_summary?: string;
  content_length?: number;
  chunks_count?: number | null;
  error_msg?: string | null;
  track_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RagDocumentsResponse {
  documents: RagDocument[];
  pagination: { page: number; page_size: number; total_count: number; total_pages: number };
  status_counts: Record<string, number>;
}

export type RagQueryMode = "mix" | "hybrid" | "local" | "global" | "naive";
export type ChatQueryMode = RagQueryMode | "bypass";

export interface RagReference {
  reference_id: string;
  file_path: string;
}

export type ChatMessageStatus = "Streaming" | "Completed" | "Cancelled" | "Failed";

export interface ChatConversation {
  id: string;
  title: string;
  createdAt: string;
  lastMessageAt: string;
}

export interface ChatMessageRecord {
  id: string;
  role: "User" | "Assistant";
  content: string;
  mode: ChatQueryMode;
  references: RagReference[] | null;
  status: ChatMessageStatus;
  createdAt: string;
}
