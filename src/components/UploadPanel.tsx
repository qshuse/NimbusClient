"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn, formatBytes } from "@/lib/format";
import { ApiClientError } from "@/lib/api-client";
import { fileService } from "@/lib/services";
import type { FileObject, UploadConfig } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, Input, Label, ProgressBar, StatusBadge } from "./ui";

type ItemStatus = "queued" | "uploading" | "done" | "error";

interface QueueItem {
  key: string;
  file: File;
  mode: "Direct" | "Multipart";
  status: ItemStatus;
  loaded: number;
  parts?: { done: number; total: number };
  result?: FileObject;
  error?: string;
  controller?: AbortController;
  startedAt?: number;
  finishedAt?: number;
}

const statusLabel: Record<ItemStatus, string> = { queued: "Chờ", uploading: "Đang upload", done: "Xong", error: "Lỗi" };

export function UploadPanel({ onUploaded }: { onUploaded?: () => void }) {
  const [config, setConfig] = useState<UploadConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [refName, setRefName] = useState("");
  const [refKey, setRefKey] = useState("");
  const [items, setItems] = useState<QueueItem[]>([]);
  const [running, setRunning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextQueueId = useRef(0);

  useEffect(() => {
    fileService.getUploadConfig().then(setConfig).catch((e: Error) => setConfigError(e.message));
  }, []);

  const update = (key: string, patch: Partial<QueueItem>) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const addFiles = useCallback(
    (files: FileList | File[]) => {
      if (!config) return;
      const added = Array.from(files).map<QueueItem>((file) => ({
        key: String(++nextQueueId.current),
        file,
        mode: file.size > config.multipartThresholdBytes ? "Multipart" : "Direct",
        status: "queued",
        loaded: 0,
      }));
      setItems((prev) => [...prev, ...added]);
    },
    [config],
  );

  const refError = (refName.trim() === "") !== (refKey.trim() === "") ? "RefName và RefKey phải nhập cùng nhau" : null;

  async function uploadOne(item: QueueItem) {
    const controller = new AbortController();
    update(item.key, { status: "uploading", loaded: 0, error: undefined, controller, startedAt: performance.now() });
    const ref = refName.trim() && refKey.trim() ? { refName: refName.trim(), refKey: refKey.trim() } : {};
    try {
      const result =
        item.mode === "Multipart"
          ? await fileService.uploadMultipart(item.file, ref, (loaded, parts) => update(item.key, { loaded, parts }), controller.signal)
          : await fileService.uploadDirect(item.file, ref, (loaded) => update(item.key, { loaded }), controller.signal);
      update(item.key, { status: "done", loaded: item.file.size, result, controller: undefined, finishedAt: performance.now() });
      onUploaded?.();
    } catch (e) {
      const message = e instanceof ApiClientError ? `${e.code}: ${e.message}` : (e as Error).message;
      update(item.key, { status: "error", error: message, controller: undefined, finishedAt: performance.now() });
    }
  }

  async function uploadAll() {
    setRunning(true);
    // Lần lượt từng file (multipart tự upload 3 part song song)
    for (const item of items.filter((it) => it.status === "queued" || it.status === "error")) {
      await uploadOne(item);
    }
    setRunning(false);
  }

  const pending = items.filter((it) => it.status === "queued" || it.status === "error").length;

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4">
        <Card title="Cấu hình upload (từ BE)">
          {configError && <ErrorBox>Không lấy được upload-config: {configError}</ErrorBox>}
          {!config && !configError && <p className="text-sm text-zinc-500">Đang tải…</p>}
          {config && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-zinc-500">Ngưỡng multipart</dt>
              <dd className="text-right font-medium">&gt; {formatBytes(config.multipartThresholdBytes)}</dd>
              <dt className="text-zinc-500">Part size</dt>
              <dd className="text-right font-medium">{formatBytes(config.partSizeBytes)}</dd>
              <dt className="text-zinc-500">Tối đa (thường)</dt>
              <dd className="text-right font-medium">{formatBytes(config.maxDirectUploadBytes)}</dd>
              <dt className="text-zinc-500">Tối đa (multipart)</dt>
              <dd className="text-right font-medium">{formatBytes(config.maxMultipartUploadBytes)}</dd>
              <dt className="text-zinc-500">Extension</dt>
              <dd className="text-right font-medium">{config.allowedExtensions.length ? config.allowedExtensions.join(", ") : "Tất cả"}</dd>
            </dl>
          )}
        </Card>

        <Card title="Gắn với bản ghi (tuỳ chọn)">
          <div className="space-y-3">
            <label className="block">
              <Label hint="tên bảng / entity">RefName</Label>
              <Input value={refName} onChange={(e) => setRefName(e.target.value)} placeholder="Product" maxLength={100} />
            </label>
            <label className="block">
              <Label hint="ID bản ghi trong bảng đó">RefKey</Label>
              <Input value={refKey} onChange={(e) => setRefKey(e.target.value)} placeholder="vd: 42 hoặc GUID của product" maxLength={100} />
            </label>
            {refError && <p className="text-xs text-rose-600">{refError}</p>}
          </div>
        </Card>
      </div>

      <Card
        title={`Hàng đợi (${items.length})`}
        actions={
          <>
            <Button variant="ghost" onClick={() => setItems((p) => p.filter((it) => it.status !== "done"))} disabled={running}>
              Xoá file đã xong
            </Button>
            <Button onClick={uploadAll} disabled={!pending || running || !!refError || !config}>
              {running ? "Đang upload…" : `Upload ${pending || ""}`}
            </Button>
          </>
        }
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
            dragging
              ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10"
              : "border-zinc-300 hover:border-indigo-400 dark:border-zinc-700",
          )}
        >
          <p className="text-sm font-medium">Kéo thả file vào đây hoặc bấm để chọn</p>
          <p className="mt-1 text-xs text-zinc-500">
            {config ? `File > ${formatBytes(config.multipartThresholdBytes)} tự dùng multipart upload` : "Đang tải cấu hình…"}
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {items.length > 0 && (
          <ul className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {items.map((it) => {
              const percent = it.file.size ? (it.loaded / it.file.size) * 100 : 100;
              const seconds = it.startedAt && it.finishedAt ? (it.finishedAt - it.startedAt) / 1000 : null;
              return (
                <li key={it.key} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium" title={it.file.name}>
                      {it.file.name}
                    </span>
                    <span className="text-xs text-zinc-500">{formatBytes(it.file.size)}</span>
                    <Badge tone={it.mode === "Multipart" ? "violet" : "gray"}>{it.mode}</Badge>
                    <StatusBadge status={it.status} label={statusLabel[it.status]} />
                    {it.status === "uploading" ? (
                      <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => it.controller?.abort()}>
                        Huỷ
                      </Button>
                    ) : (
                      it.status !== "done" && (
                        <Button
                          variant="ghost"
                          className="px-2 py-1 text-xs"
                          disabled={running}
                          onClick={() => setItems((p) => p.filter((x) => x.key !== it.key))}
                        >
                          Bỏ
                        </Button>
                      )
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={percent} tone={it.status === "error" ? "red" : it.status === "done" ? "green" : "indigo"} />
                    <span className="w-28 shrink-0 text-right text-xs tabular-nums text-zinc-500">
                      {it.parts ? `part ${it.parts.done}/${it.parts.total} · ` : ""}
                      {percent.toFixed(0)}%
                    </span>
                  </div>
                  {it.error && <p className="mt-1 text-xs text-rose-600">{it.error}</p>}
                  {it.result && (
                    <p className="mt-1 truncate text-xs text-zinc-500">
                      id <code className="font-mono">{it.result.id}</code>
                      {seconds !== null && ` · ${seconds.toFixed(1)}s`}
                      {it.result.refName && ` · ${it.result.refName}/${it.result.refKey}`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
