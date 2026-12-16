import type { Metadata } from "next";
import { Be_Vietnam_Pro, Geist_Mono } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { defaultLocale, translate } from "@/lib/i18n";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const workspaceSans = Be_Vietnam_Pro({
  variable: "--font-workspace",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: translate(defaultLocale, "meta.title"),
  icons: {
    icon: { url: "/nimbus-mark.png", type: "image/png", sizes: "192x192" },
    apple: { url: "/nimbus-mark.png", sizes: "192x192" },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={defaultLocale}
      data-theme="light"
      suppressHydrationWarning
      className={`${workspaceSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col"><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
