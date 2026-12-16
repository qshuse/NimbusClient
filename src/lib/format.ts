export function formatBytes(bytes: number, locale: string): string {
  const size = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = size < 1024 ? 0 : Math.min(units.length - 1, Math.floor(Math.log(size) / Math.log(1024)));
  const digits = i === 0 ? 0 : 1;
  return `${(size / 1024 ** i).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${units[i]}`;
}

export function formatDate(value: string, locale: string): string {
  return new Date(value).toLocaleString(locale, { dateStyle: "short", timeStyle: "medium" });
}

export function splitRagSource(source: string): { fileId: string | null; fileName: string } {
  const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_(.+)$/i.exec(source);
  return match ? { fileId: match[1], fileName: match[2] } : { fileId: null, fileName: source };
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
