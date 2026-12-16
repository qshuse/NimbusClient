import type { SVGProps } from "react";
import Image from "next/image";
import { useLanguage } from "./LanguageProvider";

const paths = {
  book: ["M12 5.5C9 3.5 5.5 3.5 3 4.5v14c3-1 6.5-1 9 1 2.5-2 6-2 9-1v-14c-2.5-1-6-1-9 1Zm0 0v14"],
  overview: ["M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
  file: ["M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"],
  folder: ["M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"],
  chat: ["M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-5 2 1.5-4.5A7.5 7.5 0 0 1 4 11.5v-1A7.5 7.5 0 0 1 11.5 3h1A7.5 7.5 0 0 1 20 10.5z", "M8 10h8M8 14h5"],
  shield: ["M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z", "m9 12 2 2 4-4"],
  upload: ["M12 16V4m-5 5 5-5 5 5", "M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"],
  download: ["M12 3v13m-5-5 5 5 5-5", "M4 17v3h16v-3"],
  refresh: ["M20 7v5h-5M4 17v-5h5", "M6.2 7.5a7 7 0 0 1 11.2-1L20 12M4 12l2.6 5.5a7 7 0 0 0 11.2-1"],
  search: ["M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13ZM16 16l4.5 4.5"],
  settings: ["M4 7h16M4 12h16M4 17h16", "M8 5v4m8 1v4m-6 1v4"],
  link: ["m10 13 4-4", "M8 16H7a4 4 0 0 1 0-8h3m4 0h3a4 4 0 0 1 0 8h-3"],
  arrow: ["M4 12h15m-6-6 6 6-6 6"],
  arrowDown: ["M12 4v15m-6-6 6 6 6-6"],
  arrowUp: ["M12 20V5m-6 6 6-6 6 6"],
  close: ["m6 6 12 12M18 6 6 18"],
  menu: ["M4 6h16M4 12h16M4 18h16"],
  sidebarCollapse: ["M3 5h18v14H3zM9 5v14m7-10-3 3 3 3"],
  sidebarExpand: ["M3 5h18v14H3zM9 5v14m4-10 3 3-3 3"],
  copy: ["M8 8h12v12H8zM16 8V4H4v12h4"],
  logout: ["M10 4H5v16h5m2-8h8m-3-3 3 3-3 3"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0"],
  trash: ["M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"],
  send: ["m3 11 17-7-5 16-3.5-6.5L3 11Zm8.5 2.5L20 4"],
  plus: ["M12 5v14M5 12h14"],
  history: ["M3 12a9 9 0 1 0 2.6-6.4L3 8", "M3 3v5h5", "M12 7v5l3 2"],
  edit: ["M4 20h4L19 9l-4-4L4 16z", "M13.5 6.5l4 4"],
  chevron: ["m9 10 3 3 3-3"],
  eye: ["M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z", "M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"],
  sun: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
  moon: ["M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"],
  stop: ["M8 8h8v8H8z"],
  sparkle: ["M12 3v4m0 10v4M3 12h4m10 0h4", "m6.3 6.3 2.1 2.1m7.2 7.2 2.1 2.1m0-11.4-2.1 2.1m-7.2 7.2-2.1 2.1"],
  alert: ["M12 9v4m0 3.5v.01", "M10.3 4.2 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  eyeOff: ["m3 3 18 18M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-2.4 2.8M6 7.8A16 16 0 0 0 2 12s3.5 6 10 6a10 10 0 0 0 4-.8"],
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {paths[name].map((path) => <path key={path} d={path} />)}
    </svg>
  );
}

export function Brand({ large = false }: { large?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="inline-flex items-center gap-3">
      <BrandMark size={large ? 44 : 40} />
      <span className="text-[1.22rem] font-bold tracking-[-.045em]">{t("meta.title")}</span>
    </div>
  );
}

export function BrandMark({ size, className }: { size: number; className?: string }) {
  return <Image src="/nimbus-mark.png" alt="" width={size} height={size} className={className} unoptimized />;
}
