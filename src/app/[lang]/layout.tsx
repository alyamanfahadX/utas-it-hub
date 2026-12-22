import type { Metadata } from "next";
import { Beiruti } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import SiteHeader from "@/components/SiteHeader";
import { courses, years } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

// One family for both scripts. It was drawn for street signs, so long course names stay readable in narrow tiles.
const beiruti = Beiruti({ subsets: ["arabic", "latin"], variable: "--font-beiruti", display: "swap" });

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = getDict(isLocale(lang) ? lang : "ar");
  return { title: { default: `${t.siteName}: ${t.homeTitle}`, template: `%s | ${t.siteName}` }, description: t.tagline };
}

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

const searchItems = courses.map(({ code, en, ar, offerings }) => ({ code, en, ar, year: Math.min(...offerings.map((o) => o.year)) }));

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`${beiruti.variable} h-full`} data-scroll-behavior="smooth">
      <body className="flex min-h-full flex-col">
        <a href="#main" className="btn btn-solid absolute start-4 top-2 z-50 -translate-y-24 focus:translate-y-0">{t.skip}</a>
        <SiteHeader lang={lang} t={t} years={years} items={searchItems} />
        <main id="main" className="flex-1 pb-20">{children}</main>
        <footer className="bg-ink text-white">
          <div className="page flex flex-col justify-between gap-x-10 gap-y-3 py-8 sm:flex-row sm:items-center">
            <div className="max-w-xl space-y-4">
              <Image src="/logo/bilingual-reverse.svg" alt={t.siteName} width={152} height={34} className="h-12 w-auto" />
              <p>{t.footer}</p>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 font-semibold">
              {years.map((n) => <li key={n}><Link href={`/${lang}/year/${n}`} className="inline-flex min-h-9 items-center underline-offset-4 hover:underline">{t.year} {n}</Link></li>)}
              <li><Link href={`/${lang}/contribute`} className="inline-flex min-h-9 items-center underline-offset-4 hover:underline">{t.contribute}</Link></li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
