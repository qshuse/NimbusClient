import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/format";
import type { MessageKey, Translate } from "@/lib/i18n";
import { describeError } from "@/lib/i18n/errors";
import { Icon, type IconName } from "./Icon";
import { useLanguage } from "./LanguageProvider";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "border border-transparent bg-primary text-white shadow-[0_1px_2px_#13558d25] hover:bg-primary-hover",
  secondary: "border bg-card text-foreground hover:border-border-strong hover:bg-muted",
  danger: "border border-transparent bg-rose-700 text-white hover:bg-rose-800",
  ghost: "border border-transparent text-muted-foreground hover:bg-primary-soft hover:text-primary",
};

const sizes = {
  md: "min-h-10 px-4 py-2",
  icon: "size-10 shrink-0",
} as const;

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: keyof typeof sizes;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md text-[.9375rem] leading-tight font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        sizes[size],
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

const field =
  "min-h-11 w-full rounded-md border bg-card px-3.5 py-2 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-muted";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(field, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(field, "pr-8", className)} {...props} />;
}

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: string; htmlFor?: string }) {
  const classes = "mb-1.5 block text-sm font-semibold text-foreground";
  const content = <>{children}{hint && <span className="ml-1 font-normal text-muted-foreground">{hint}</span>}</>;
  return htmlFor ? <label htmlFor={htmlFor} className={classes}>{content}</label> : <span className={classes}>{content}</span>;
}

export function Card({ title, icon, actions, children, className }: {
  title?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("workspace-panel min-w-0 rounded-[11px] border bg-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2.5 border-b px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary sm:size-9"><Icon name={icon} className="size-4.5" /></span>}
            {title && <h2 className="min-w-0 text-base leading-snug font-bold tracking-[-.02em] sm:text-lg">{title}</h2>}
          </div>
          {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="min-w-0 p-3 sm:p-5">{children}</div>
    </section>
  );
}

const tones = {
  gray: "bg-chip text-muted-foreground",
  green: "bg-success-soft text-success",
  blue: "bg-primary-soft text-primary",
  amber: "bg-warning-soft text-warning",
  red: "bg-danger-soft text-danger",
  violet: "bg-violet-soft text-violet",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[.8125rem] leading-tight font-semibold", tones[tone])}>{children}</span>;
}

const statusTone: Record<string, Tone> = {
  Completed: "green", processed: "green", done: "green",
  Uploading: "blue", processing: "blue", uploading: "blue", preprocessed: "violet",
  pending: "amber", queued: "gray",
  Aborted: "gray", failed: "red", error: "red",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const { t } = useLanguage();
  return <Badge tone={statusTone[status] ?? "gray"}><span className="size-1.5 rounded-full bg-current opacity-75" />{label ?? statusText(status, t)}</Badge>;
}

const statusLabels: Record<string, MessageKey> = {
  Completed: "status.completed", processed: "status.ready", done: "status.completed",
  Uploading: "status.uploading", uploading: "status.uploading", processing: "status.processing",
  preprocessed: "status.preprocessed", pending: "status.pending", queued: "status.queued",
  Aborted: "status.aborted", failed: "status.failed", error: "common.error",
};

export function statusText(status: string, t: Translate) {
  return t(Object.hasOwn(statusLabels, status) ? statusLabels[status] : "status.unknown");
}

export function ProgressBar({ value, tone = "blue" }: { value: number; tone?: "blue" | "green" | "red" }) {
  const { t } = useLanguage();
  const color = tone === "green" ? "bg-emerald-500" : tone === "red" ? "bg-rose-500" : "bg-primary";
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={t("upload.progress")} aria-valuenow={Math.round(percent)}>
      <div className={cn("h-full rounded-full transition-[width] duration-200", color)} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function ErrorBox({ children, error, summary }: { children?: ReactNode; error?: unknown; summary?: MessageKey }) {
  const { t } = useLanguage();
  const issue = error == null ? undefined : describeError(error);
  const message = issue ? t(summary ?? issue.key) : null;
  return (
    <div role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-3 text-[.9375rem] wrap-anywhere text-danger">
      {children}
      {message}
      {issue?.detail && issue.detail !== message && <ErrorDetails detail={issue.detail} />}
    </div>
  );
}

export function ErrorDetails({ detail }: { detail: string }) {
  const { t } = useLanguage();
  return (
    <details className="mt-1 text-sm">
      <summary className="cursor-pointer">{t("error.details")}</summary>
      <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{detail}</p>
    </details>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md border border-primary-border bg-primary-soft px-3.5 py-3 text-[.9375rem] text-primary">
      <Icon name="check" className="mt-px size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function EmptyState({ icon, title }: { icon: IconName; title: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-9 text-center">
      <span className="mb-1 grid size-12 place-items-center rounded-lg bg-primary-soft text-primary">
        <Icon name={icon} className="size-5" />
      </span>
      <p className="text-base font-semibold text-foreground">{title}</p>
    </div>
  );
}
