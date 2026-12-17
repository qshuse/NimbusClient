"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn, formatBytes } from "@/lib/format";
import { fileService } from "@/lib/services/file-service";
import type { UploadConfig } from "@/lib/types";
import { Icon } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { Button, Card, ErrorBox, ProgressBar, StatusBadge } from "./ui";

type ItemStatus = "queued" | "uploading" | "done" | "error";

interface QueueItem {
  key: string;
  file: File;
  mode: "Direct" | "Multipart";
  status: ItemStatus;
  loaded: number;
  parts?: { done: number; total: number };
  error?: unknown;
  controller?: AbortController;
}

export function UploadPanel({ onUploaded }: { onUploaded?: () => void }) {
  const { t, localeTag } = useLanguage();
  const [config, setConfig] = useState<UploadConfig | null>(null);
  const [configError, setConfigError] = useState<unknown>(null);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [running, setRunning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextQueueId = useRef(0);

  useEffect(() => {
    fileService.getUploadConfig().then(setConfig).catch(setConfigError);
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

  async function uploadOne(item: QueueItem) {
    const controller = new AbortController();
    update(item.key, { status: "uploading", loaded: 0, error: undefined, controller });
    try {
      if (item.mode === "Multipart") {
        await fileService.uploadMultipart(item.file, {}, (loaded, parts) => update(item.key, { loaded, parts }), controller.signal);
      } else {
        await fileService.uploadDirect(item.file, {}, (loaded) => update(item.key, { loaded }), controller.signal);
      }
      update(item.key, { status: "done", loaded: item.file.size, controller: undefined });
      onUploaded?.();
    } catch (e) {
      update(item.key, { status: "error", error: e, controller: undefined });
    }
  }

  async function uploadAll() {
    setRunning(true);
    for (const item of items.filter((it) => it.status === "queued" || it.status === "error")) {
      await uploadOne(item);
    }
    setRunning(false);
  }

  const pending = items.filter((it) => it.status === "queued" || it.status === "error").length;

  return (
    <Card
      title={t("upload.section")}
      icon="upload"
      actions={
        <>
          {items.some((item) => item.status === "done") && (
            <Button variant="ghost" onClick={() => setItems((previous) => previous.filter((item) => item.status !== "done"))} disabled={running}>
              {t("upload.clear")}
            </Button>
          )}
          <Button onClick={uploadAll} disabled={!pending || running || !config}>
            <Icon name="upload" className="size-4" /> {running ? t("upload.submitting") : pending > 0
              ? t(pending === 1 ? "upload.count.one" : "upload.count.other", { count: pending }) : t("upload.submit")}
          </Button>
        </>
      }
    >
      {configError != null && <div className="mb-4"><ErrorBox summary="upload.configError" error={configError} /></div>}
      <input
        ref={inputRef}
        aria-label={t("upload.input")}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files) addFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={!config}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "group grid min-h-36 w-full justify-items-center rounded-lg border border-dashed px-4 py-5 text-center transition disabled:cursor-not-allowed sm:min-h-40",
          dragging ? "border-primary bg-primary-soft" : "border-border-strong bg-surface-sunken hover:border-primary hover:bg-primary-soft",
        )}
      >
        <span className="grid size-10 place-items-center rounded-lg border border-primary-border bg-card text-primary">
          <Icon name="upload" className="size-5" />
        </span>
        <span className="mt-3 text-sm font-bold text-primary">{t("upload.drop")}</span>
        <span className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {config ? t("upload.maxSize", { size: formatBytes(config.maxMultipartUploadBytes, localeTag) })
            : t(configError != null ? "upload.retryConfig" : "upload.loadingConfig")}
        </span>
      </button>

      {items.length > 0 && (
        <ul className="mt-4 divide-y rounded-lg border" aria-label={t("upload.queue")}>
          {items.map((item) => {
            const percent = item.file.size ? (item.loaded / item.file.size) * 100 : 100;
            const percentText = (percent / 100).toLocaleString(localeTag, { style: "percent", maximumFractionDigits: 0 });

            return (
              <li key={item.key} className="px-3 py-3 sm:px-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><Icon name="file" className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" title={item.file.name}>{item.file.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{t("upload.fileInfo", {
                      size: formatBytes(item.file.size, localeTag), type: t(item.mode === "Multipart" ? "files.multipart" : "files.direct"),
                    })}</p>
                  </div>
                  <StatusBadge status={item.status} />
                  {item.status === "uploading" ? (
                    <Button variant="ghost" onClick={() => item.controller?.abort()}>{t("common.cancel")}</Button>
                  ) : item.status !== "done" && (
                    <Button variant="ghost" disabled={running} onClick={() => setItems((previous) => previous.filter((entry) => entry.key !== item.key))}>{t("upload.remove")}</Button>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <ProgressBar value={percent} tone={item.status === "error" ? "red" : item.status === "done" ? "green" : "blue"} />
                  <span className="shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {item.parts ? t("upload.parts", { ...item.parts, percent: percentText }) : percentText}
                  </span>
                </div>
                {item.error != null && <div className="mt-2"><ErrorBox error={item.error} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      {config && (
        <details className="mt-4 rounded-lg border bg-muted">
          <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 font-semibold marker:content-none">
            <Icon name="settings" className="size-4 text-primary" />
            <span className="flex-1 text-sm">{t("upload.limits")}</span>
            <Icon name="chevron" className="size-4 text-muted-foreground" />
          </summary>
          <dl className="grid max-w-xl grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 border-t px-3 py-3 text-sm">
            <dt className="text-muted-foreground">{t("upload.threshold")}</dt><dd className="font-semibold">{formatBytes(config.multipartThresholdBytes, localeTag)}</dd>
            <dt className="text-muted-foreground">{t("upload.partSize")}</dt><dd className="font-semibold">{formatBytes(config.partSizeBytes, localeTag)}</dd>
            <dt className="text-muted-foreground">{t("upload.directMax")}</dt><dd className="font-semibold">{formatBytes(config.maxDirectUploadBytes, localeTag)}</dd>
            <dt className="text-muted-foreground">{t("upload.multipartMax")}</dt><dd className="font-semibold">{formatBytes(config.maxMultipartUploadBytes, localeTag)}</dd>
            <dt className="text-muted-foreground">{t("upload.formats")}</dt>
            <dd className="max-w-36 break-words text-right font-semibold">{config.allowedExtensions.length
              ? new Intl.ListFormat(localeTag).format(config.allowedExtensions) : t("common.all")}</dd>
          </dl>
        </details>
      )}
    </Card>
  );
}
