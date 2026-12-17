"use client";

import { useCallback, useEffect, useState } from "react";
import { cn, formatDate, splitRagSource } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { ragService } from "@/lib/services/rag-service";
import type { RagDocumentsResponse } from "@/lib/types";
import { Icon, type IconName } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { Button, Card, EmptyState, ErrorBox, ErrorDetails, Notice, StatusBadge, statusText } from "./ui";

const ACTIVE = new Set(["pending", "processing", "preprocessed"]);

const SUMMARY: { label: MessageKey; keys: string[] | null; tone: string; icon: IconName }[] = [
  { label: "rag.total", keys: null, tone: "text-foreground", icon: "file" },
  { label: "status.ready", keys: ["processed"], tone: "text-success", icon: "check" },
  { label: "status.processing", keys: ["pending", "processing", "preprocessed"], tone: "text-primary", icon: "refresh" },
  { label: "common.error", keys: ["failed"], tone: "text-danger", icon: "alert" },
];

export function RagDocumentsPanel({ refreshSignal }: { refreshSignal: number }) {
  const { t, localeTag } = useLanguage();
  const [docs, setDocs] = useState<RagDocumentsResponse | null>(null);
  const [docsError, setDocsError] = useState<unknown>(null);
  const [retryError, setRetryError] = useState<unknown>(null);
  const [retryRequested, setRetryRequested] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      setDocs(await ragService.documents());
      setDocsError(null);
    } catch (e) {
      setDocsError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs, refreshSignal]);

  const hasActive = docs?.documents.some((d) => ACTIVE.has(d.status)) ?? false;
  useEffect(() => {
    const id = setInterval(loadDocs, hasActive ? 3000 : 10000);
    return () => clearInterval(id);
  }, [hasActive, loadDocs]);

  async function reprocess() {
    setRetryError(null);
    setRetryRequested(false);
    try {
      await ragService.reprocessFailed();
      setRetryRequested(true);
      loadDocs();
    } catch (e) {
      setRetryError(e);
    }
  }

  const counts = docs?.status_counts ?? {};
  const failed = counts.failed ?? 0;
  const total = docs?.pagination.total_count ?? 0;
  const otherStatuses = Object.entries(counts).filter(
    ([k, v]) => k !== "all" && v > 0 && !SUMMARY.some((s) => s.keys?.includes(k)),
  );

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {SUMMARY.map((s) => (
          <div key={s.label} className="workspace-panel flex items-center gap-2 rounded-[11px] border bg-card px-2.5 py-3 sm:gap-3 sm:px-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary sm:size-10">
              <Icon name={s.icon} className="size-4 sm:size-5" />
            </span>
            <div>
              <dt className="text-xs font-semibold text-muted-foreground sm:text-sm">{t(s.label)}</dt>
              <dd className={cn("mt-0.5 text-xl leading-none font-bold tabular-nums tracking-[-.03em] sm:text-2xl", s.tone)}>
                {(s.keys ? s.keys.reduce((sum, k) => sum + (counts[k] ?? 0), 0) : total).toLocaleString(localeTag)}
              </dd>
            </div>
          </div>
        ))}
      </dl>

      <Card
        title={t("rag.section")}
        icon="file"
        actions={
          <>
            {failed > 0 && (
              <Button variant="secondary" onClick={reprocess}>
                <Icon name="refresh" className="size-4" /> {t(failed === 1 ? "rag.retry.one" : "rag.retry.other", { count: failed })}
              </Button>
            )}
            <Button variant="secondary" onClick={loadDocs} disabled={loading}>
              <Icon name="refresh" className={cn("size-4", loading && "animate-spin")} /> {t("common.refresh")}
            </Button>
          </>
        }
      >
        {otherStatuses.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {otherStatuses.map(([k, v]) => (
              <StatusBadge key={k} status={k} label={t("common.statusCount", { status: statusText(k, t), count: v })} />
            ))}
          </div>
        )}
        {retryRequested && <div className="mb-4"><Notice>{t("rag.retryStarted")}</Notice></div>}
        {retryError != null && <div className="mb-4"><ErrorBox error={retryError} /></div>}
        {docsError != null && <div className="mb-4"><ErrorBox error={docsError} /></div>}

        {!docs ? (
          <p role="status" className="rounded-lg border px-4 py-10 text-center text-[.9375rem] text-muted-foreground">{t("common.loadingFiles")}</p>
        ) : docs.documents.length === 0 ? (
          <div className="rounded-lg border">
            <EmptyState icon="file" title={t("common.noFiles")} />
          </div>
        ) : (
          <div className="workspace-table-region rounded-lg border">
            <table role="table" aria-label={t("rag.section")} className="workspace-table w-full table-fixed text-left text-sm">
              <thead>
                <tr>
                  <th scope="col">{t("common.fileName")}</th>
                  <th scope="col" className="w-32">{t("common.status")}</th>
                  <th scope="col" className="w-20">{t("rag.chunks")}</th>
                  <th scope="col" className="w-28">{t("rag.length")}</th>
                  <th scope="col" className="w-40">{t("rag.updatedAt")}</th>
                </tr>
              </thead>
              <tbody>
                {docs.documents.map((d) => {
                  const { fileName } = splitRagSource(d.file_path);
                  return (
                    <tr key={d.id}>
                      <td className="table-wide">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                            <Icon name="file" className="size-4.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold wrap-anywhere">{fileName}</div>
                            {d.error_msg && <div className="mt-1 text-sm text-danger">{t("rag.documentError")}<ErrorDetails detail={d.error_msg} /></div>}
                          </div>
                        </div>
                      </td>
                      <td><span className="table-cell-label" aria-hidden="true">{t("common.status")}</span><StatusBadge status={d.status} /></td>
                      <td className="tabular-nums"><span className="table-cell-label" aria-hidden="true">{t("rag.chunks")}</span>{d.chunks_count?.toLocaleString(localeTag) ?? t("common.empty")}</td>
                      <td className="tabular-nums">
                        <span className="table-cell-label" aria-hidden="true">{t("rag.length")}</span>
                        {d.content_length != null ? t(d.content_length === 1 ? "rag.characters.one" : "rag.characters.other", { count: d.content_length }) : t("common.empty")}
                      </td>
                      <td className="text-muted-foreground"><span className="table-cell-label" aria-hidden="true">{t("rag.updatedAt")}</span>{d.updated_at ? formatDate(d.updated_at, localeTag) : t("common.empty")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
