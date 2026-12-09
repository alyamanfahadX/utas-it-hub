import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import { UploadIcon } from "@/components/icons";
import { getDict, isLocale, locales } from "@/lib/i18n";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: "UTAS IT Hub",
  description: "Summaries, slides and questions for UTAS IT students",
};

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const other = lang === "ar" ? "en" : "ar";
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`${plex.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-lg">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href={`/${lang}`} className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-sm font-bold text-white shadow-md shadow-brand-500/30">IT</span>
              <span className="text-lg font-bold tracking-tight text-slate-900" dir="ltr">UTAS <span className="text-brand-600">IT Hub</span></span>
            </Link>
            <div className="flex items-center gap-2">
              <Link href={`/${lang}/contribute`} className="hidden items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 sm:inline-flex">
                <UploadIcon className="h-4 w-4" />{t.contribute}
              </Link>
              <Link href={`/${other}`} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">{t.switchLang}</Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
            <span dir="ltr" className="font-semibold text-slate-700">UTAS IT Hub</span>
            <span className="text-center">{t.footer}</span>
            <Link href={`/${lang}/contribute`} className="text-brand-600 hover:underline">{t.contribute}</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
