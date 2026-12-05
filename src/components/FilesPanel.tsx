"use client";

import { useCallback, useEffect, useState } from "react";
import { formatBytes, formatDate } from "@/lib/format";
import { fileService } from "@/lib/services";
import type { FileObject } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, Input, Label, Select, StatusBadge } from "./ui";

const PAGE_SIZE = 20;

export function FilesPanel({ refreshSignal, canDownload, canDelete }: { refreshSignal: number; canDownload: boolean; canDelete: boolean }) {
  const [filters, setFilters] = useState({ keyword: "", status: "", refName: "", refKey: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: FileObject[]; total: number; pages: number }>({ items: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fileService.search({ ...applied, pageNumber: page, pageSize: PAGE_SIZE });
      setData({ items: res.metadata ?? [], total: res.totalCount, pages: res.totalPage });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    load();
  }, [load, refreshSignal]);

  async function remove(file: FileObject) {
    if (!confirm(`Xoá "${file.fileName}"? (xoá trên MinIO, metadata soft delete)`)) return;
    try {
      await fileService.remove(file.id);
      load();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <Card
      title={`File trong Nimbus (${data.total})`}
      actions={
        <Button variant="secondary" onClick={load} disabled={loading}>
          {loading ? "Đang tải…" : "Làm mới"}
        </Button>
      }
    >
      <form
        className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setApplied(filters);
        }}
      >
        <label>
          <Label>Tên file</Label>
          <Input value={filters.keyword} onChange={(e) => setFilters({ ...filters, keyword: e.target.value })} placeholder="Tìm theo tên…" />
        </label>
        <label>
          <Label>Trạng thái</Label>
          <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">Tất cả</option>
            <option value="Completed">Completed</option>
            <option value="Uploading">Uploading</option>
            <option value="Aborted">Aborted</option>
          </Select>
        </label>
        <label>
          <Label>RefName</Label>
          <Input value={filters.refName} onChange={(e) => setFilters({ ...filters, refName: e.target.value })} placeholder="Product" />
        </label>
        <label>
          <Label>RefKey</Label>
          <Input value={filters.refKey} onChange={(e) => setFilters({ ...filters, refKey: e.target.value })} placeholder="ID bản ghi" />
        </label>
        <div className="flex items-end">
          <Button type="submit" className="w-full">
            Lọc
          </Button>
        </div>
      </form>

      {error && <ErrorBox>{error}</ErrorBox>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="py-2 pr-3 font-medium">Tên file</th>
              <th className="py-2 pr-3 font-medium">Dung lượng</th>
              <th className="py-2 pr-3 font-medium">Kiểu</th>
              <th className="py-2 pr-3 font-medium">Trạng thái</th>
              <th className="py-2 pr-3 font-medium">Ref</th>
              <th className="py-2 pr-3 font-medium">Tạo lúc</th>
              <th className="py-2 text-right font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {data.items.map((f) => (
              <tr key={f.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                <td className="max-w-[280px] py-2 pr-3">
                  <div className="truncate font-medium" title={f.fileName}>
                    {f.fileName}
                  </div>
                  <div className="truncate font-mono text-[11px] text-zinc-400">{f.id}</div>
                </td>
                <td className="py-2 pr-3 tabular-nums">{formatBytes(f.size)}</td>
                <td className="py-2 pr-3">
                  <Badge tone={f.uploadType === "Multipart" ? "violet" : "gray"}>{f.uploadType}</Badge>
                </td>
                <td className="py-2 pr-3">
                  <StatusBadge status={f.status} />
                </td>
                <td className="py-2 pr-3 text-xs">{f.refName ? `${f.refName} / ${f.refKey}` : <span className="text-zinc-400">—</span>}</td>
                <td className="py-2 pr-3 text-xs text-zinc-500">{formatDate(f.createdAt)}</td>
                <td className="py-2 text-right">
                  <div className="inline-flex gap-1">
                    {canDownload && f.status === "Completed" && (
                      <a
                        href={fileService.downloadUrl(f.id)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                      >
                        Tải
                      </a>
                    )}
                    {canDelete && <Button variant="ghost" className="px-2 py-1 text-xs text-rose-600" onClick={() => remove(f)}>
                      Xoá
                    </Button>}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && data.items.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-sm text-zinc-500">
                  Không có file nào
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {data.pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Trước
          </Button>
          <span className="tabular-nums text-zinc-500">
            {page} / {data.pages}
          </span>
          <Button variant="secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
            Sau
          </Button>
        </div>
      )}
    </Card>
  );
}
