"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatBytes, formatDate } from "@/lib/format";
import { fileService } from "@/lib/services/file-service";
import type { FileObject } from "@/lib/types";
import { Icon } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Label, Select, StatusBadge, statusText } from "./ui";

const PAGE_SIZE = 20;

export function FilesPanel({ refreshSignal, canDownload, canDelete }: { refreshSignal: number; canDownload: boolean; canDelete: boolean }) {
  const { t, localeTag } = useLanguage();
  const [filters, setFilters] = useState({ keyword: "", status: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: FileObject[]; total: number; pages: number }>({ items: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [fileToDelete, setFileToDelete] = useState<FileObject | null>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fileService.search({ ...applied, pageNumber: page, pageSize: PAGE_SIZE });
      setData({ items: res.metadata ?? [], total: res.totalCount, pages: res.totalPage });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    load();
  }, [load, refreshSignal]);

  async function remove() {
    if (!fileToDelete) return;
    deleteDialog.current?.close();
    try {
      await fileService.remove(fileToDelete.id);
      load();
    } catch (e) {
      setError(e);
    }
  }

  return (
    <Card
      title={t("files.section")}
      icon="folder"
      actions={
        <>
          <span className="text-sm text-muted-foreground">{t(data.total === 1 ? "files.count.one" : "files.count.other", { count: data.total })}</span>
          <Button variant="secondary" onClick={load} disabled={loading}>
            <Icon name="refresh" className="size-4" />
            {t(loading ? "common.loading" : "common.refresh")}
          </Button>
        </>
      }
    >
      <form
        className="mb-4 grid gap-3 rounded-lg border bg-muted p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setApplied(filters);
        }}
      >
        <label className="min-w-0">
          <Label>{t("common.fileName")}</Label>
          <Input value={filters.keyword} onChange={(e) => setFilters({ ...filters, keyword: e.target.value })} placeholder={t("files.searchPlaceholder")} />
        </label>
        <label className="min-w-0">
          <Label>{t("common.status")}</Label>
          <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">{t("common.all")}</option>
            {(["Completed", "Uploading", "Aborted"] as const).map((status) => (
              <option key={status} value={status}>{statusText(status, t)}</option>
            ))}
          </Select>
        </label>
        <div className="flex items-end">
          <Button type="submit" className="min-h-11 w-full">
            <Icon name="search" className="size-4" /> {t("common.search")}
          </Button>
        </div>
      </form>

      {error != null && <div className="mb-4"><ErrorBox error={error} /></div>}

      {data.items.length === 0 ? (
        <div className="rounded-lg border">
          {loading ? <p role="status" className="px-4 py-9 text-center text-sm text-muted-foreground">{t("common.loadingFiles")}</p> : (
            <EmptyState icon="folder" title={t(Object.values(applied).some(Boolean) ? "files.notFound" : "common.noFiles")} />
          )}
        </div>
      ) : (
      <div className="workspace-table-region rounded-lg border">
        <table role="table" aria-label={t("files.list")} className="workspace-table w-full table-fixed text-left text-sm">
          <thead>
            <tr>
              <th scope="col">{t("common.fileName")}</th>
              <th scope="col" className="w-24">{t("files.size")}</th>
              <th scope="col" className="w-28">{t("files.uploadType")}</th>
              <th scope="col" className="w-32">{t("common.status")}</th>
              <th scope="col" className="w-40">{t("files.createdAt")}</th>
              {(canDownload || canDelete) && <th scope="col" className="w-28 text-right">{t("common.actions")}</th>}
            </tr>
          </thead>
          <tbody>
            {data.items.map((f) => (
              <tr key={f.id}>
                <td className="table-wide">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                      <Icon name="file" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="wrap-anywhere font-semibold">{f.fileName}</div>
                    </div>
                  </div>
                </td>
                <td className="tabular-nums"><span className="table-cell-label" aria-hidden="true">{t("files.size")}</span>{formatBytes(f.size, localeTag)}</td>
                <td>
                  <span className="table-cell-label" aria-hidden="true">{t("files.uploadType")}</span>
                  <Badge tone={f.uploadType === "Multipart" ? "blue" : "gray"}><span className="whitespace-nowrap">{t(f.uploadType === "Multipart" ? "files.multipart" : "files.direct")}</span></Badge>
                </td>
                <td>
                  <span className="table-cell-label" aria-hidden="true">{t("common.status")}</span>
                  <StatusBadge status={f.status} />
                </td>
                <td className="text-muted-foreground"><span className="table-cell-label" aria-hidden="true">{t("files.createdAt")}</span>{f.createdAt ? formatDate(f.createdAt, localeTag) : t("common.empty")}</td>
                {(canDownload || canDelete) && <td className="table-wide text-right">
                  <div className="inline-flex gap-1">
                    {canDownload && f.status === "Completed" && (
                      <a
                        href={fileService.downloadUrl(f.id)}
                        aria-label={t("files.downloadNamed", { file: f.fileName })}
                        title={t("common.download")}
                        className="grid size-10 place-items-center rounded-md text-primary hover:bg-primary-soft"
                      >
                        <Icon name="download" className="size-4" />
                      </a>
                    )}
                    {canDelete && <Button variant="ghost" size="icon" className="text-danger hover:bg-danger-soft hover:text-danger" aria-label={t("files.deleteNamed", { file: f.fileName })} title={t("common.delete")} onClick={() => {
                      setFileToDelete(f);
                      deleteDialog.current?.showModal();
                    }}>
                      <Icon name="trash" className="size-4" />
                    </Button>}
                  </div>
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {data.pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            {t("common.previous")}
          </Button>
          <span className="tabular-nums text-muted-foreground">
            {t("common.page", { page, pages: data.pages })}
          </span>
          <Button variant="secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
            {t("common.next")}
          </Button>
        </div>
      )}
      {canDelete && (
        <dialog ref={deleteDialog} aria-labelledby="delete-title" aria-describedby="delete-message"
          className="workspace-dialog fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-xl border bg-card p-4 text-foreground shadow-xl sm:p-5"
          onClose={() => setFileToDelete(null)}>
          <h2 id="delete-title" className="text-lg font-bold">{t("files.deleteTitle")}</h2>
          <p id="delete-message" className="mt-2 wrap-anywhere">{fileToDelete && t("files.deleteConfirm", { file: fileToDelete.fileName })}</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" autoFocus onClick={() => deleteDialog.current?.close()}>{t("common.cancel")}</Button>
            <Button type="button" variant="danger" onClick={remove}>{t("common.delete")}</Button>
          </div>
        </dialog>
      )}
    </Card>
  );
}
