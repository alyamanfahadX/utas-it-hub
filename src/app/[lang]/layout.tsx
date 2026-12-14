import type { Metadata } from "next";
import { Geist, Geist_Mono, Readex_Pro } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import Sidebar, { type NavYear } from "@/components/Sidebar";
import { courses, levels, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

// Latin text renders in Geist, Arabic falls through to Readex Pro.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const readex = Readex_Pro({ subsets: ["arabic", "latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-readex", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "UTAS IT Hub",
  description: "Summaries, slides and questions for UTAS IT students",
};

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

const navYears: NavYear[] = years.map((n) => ({
  n,
  level: levels[n],
  count: courses.filter((c) => c.offerings.some((o) => o.year === n)).length,
  majors: tracksForYear(n).map((m) => ({ slug: m.slug, en: m.en })),
}));

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`${geist.variable} ${readex.variable} ${mono.variable} h-full`}>
      <body className="min-h-full font-sans lg:flex">
        <Sidebar lang={lang} t={t} years={navYears} />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1">{children}</main>
          <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-[13px] text-slate-500 sm:px-8">
            <div className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-6 sm:flex-row">
              <span dir="ltr" className="font-medium text-slate-700">UTAS IT Hub</span>
              <span>{t.footer}</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
