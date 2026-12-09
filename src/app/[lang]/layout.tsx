import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import { getDict, isLocale, locales } from "@/lib/i18n";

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
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <header className="border-b bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href={`/${lang}`} className="text-lg font-bold text-indigo-700">{t.siteName}</Link>
            <div className="flex items-center gap-3">
              <Link href={`/${lang}/contribute`} className="text-sm text-indigo-700 hover:underline">{t.contribute}</Link>
              <Link href={`/${other}`} className="rounded-md border px-3 py-1 text-sm hover:bg-slate-100">{t.switchLang}</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t bg-white py-4 text-center text-sm text-slate-500">{t.footer}</footer>
      </body>
    </html>
  );
}
