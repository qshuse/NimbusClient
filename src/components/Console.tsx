"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/format";
import { nimbus } from "@/lib/nimbus";
import { rag } from "@/lib/rag";
import { FilesPanel } from "./FilesPanel";
import { RagPanel } from "./RagPanel";
import { UploadPanel } from "./UploadPanel";

const TABS = [
  { id: "upload", label: "Upload" },
  { id: "files", label: "Files" },
  { id: "rag", label: "LightRAG" },
] as const;
type TabId = (typeof TABS)[number]["id"];

type Health = "checking" | "up" | "down";

function useHealth(check: () => Promise<unknown>): Health {
  const [health, setHealth] = useState<Health>("checking");
  useEffect(() => {
    let alive = true;
    const run = () => check().then(() => alive && setHealth("up"), () => alive && setHealth("down"));
    run();
    const id = setInterval(run, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [check]);
  return health;
}

function HealthDot({ label, health }: { label: string; health: Health }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
      <span
        className={cn(
          "size-2 rounded-full",
          health === "up" ? "bg-emerald-500" : health === "down" ? "bg-rose-500" : "animate-pulse bg-zinc-400",
        )}
      />
      {label}
    </span>
  );
}

export function Console() {
  const [tab, setTab] = useState<TabId>("upload");
  const [refreshSignal, setRefreshSignal] = useState(0);
  const nimbusHealth = useHealth(useCallback(() => nimbus.getUploadConfig(), []));
  const ragHealth = useHealth(useCallback(() => rag.health(), []));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Nimbus Test Console</h1>
          <p className="text-sm text-zinc-500">Upload → MinIO → RabbitMQ → worker → LightRAG (PostgreSQL)</p>
        </div>
        <div className="flex items-center gap-4">
          <HealthDot label="Nimbus API" health={nimbusHealth} />
          <HealthDot label="LightRAG" health={ragHealth} />
        </div>
      </header>

      <nav className="mb-4 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors",
              tab === t.id
                ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Giữ state các tab (hàng đợi upload, hội thoại) khi chuyển tab */}
      <div hidden={tab !== "upload"}>
        <UploadPanel onUploaded={() => setRefreshSignal((n) => n + 1)} />
      </div>
      <div hidden={tab !== "files"}>
        <FilesPanel refreshSignal={refreshSignal} />
      </div>
      <div hidden={tab !== "rag"}>
        <RagPanel refreshSignal={refreshSignal} />
      </div>
    </div>
  );
}
