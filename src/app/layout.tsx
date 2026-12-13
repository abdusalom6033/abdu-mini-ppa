import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "@fontsource-variable/manrope";
import "./globals.css";
import { cafe } from "@/data/config";

export const metadata: Metadata = {
  title: `${cafe.name}: buyurtma`,
  description: `${cafe.name}. ${cafe.tagline}. Telegram orqali buyurtma bering.`,
  applicationName: cafe.name,
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff8f1" },
    { media: "(prefers-color-scheme: dark)", color: "#17110d" },
  ],
};

/** Sahifa ko'rinishidan oldin rejimni o'rnatadi: oq-qora "chaqnash" bo'lmasin */
const THEME_INIT = `(function(){try{var m=localStorage.getItem("abdu-theme");var tg=window.Telegram&&window.Telegram.WebApp;var s=tg&&(tg.colorScheme==="dark"||tg.colorScheme==="light")?tg.colorScheme:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",m==="light"||m==="dark"?m:s)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body>{children}</body>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
    </html>
  );
}
