import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import SiteHeader from "@/components/SiteHeader";
import { majors, searchItems, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

// Thmanyah Sans is the site's typeface. Plex stands in, and is only downloaded, when the build has no key for it.
const thmanyah = process.env.THMANYAH_SRC;
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-site", display: "swap", preload: false });

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = getDict(isLocale(lang) ? lang : "ar");
  return { title: { default: `${t.siteName}: ${t.homeTitle}`, template: `%s | ${t.siteName}` }, description: t.tagline };
}

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`${thmanyah ? "font-thmanyah" : plex.variable} h-full`} data-scroll-behavior="smooth">
      {thmanyah && <head><script async src={thmanyah} fetchPriority="high" /></head>}
      <body className="flex min-h-full flex-col">
        <a href="#main" className="btn btn-solid absolute start-4 top-2 z-50 -translate-y-24 focus:translate-y-0">{t.skip}</a>
        <SiteHeader lang={lang} t={t} years={years} items={searchItems} />
        <main id="main" className="flex-1 pb-20">{children}</main>
        <footer className="on-dark bg-ink text-white">
          <div className="page grid grid-cols-[auto_1fr] gap-x-12 gap-y-10 py-12 lg:grid-cols-[1fr_auto_auto] lg:gap-x-20">
            <div className="col-span-2 max-w-sm lg:col-span-1">
              <Image src="/logo/bilingual-reverse.svg" alt={t.siteName} width={152} height={34} className="h-12 w-auto" />
              <p className="mt-5 text-white/80">{t.footer}</p>
              <Link href={`/${lang}/contribute`} className="btn mt-6 border-[1.5px] border-white/40 hover:border-white">{t.contribute}</Link>
            </div>
            <nav aria-labelledby="footer-years">
              <h2 id="footer-years" className="mb-2 font-sans text-base">{t.studyYears}</h2>
              <ul>{years.map((n) => <li key={n}><Link href={`/${lang}/year/${n}`} className="footer-link">{t.year} {n}</Link></li>)}</ul>
            </nav>
            <nav aria-labelledby="footer-majors">
              <h2 id="footer-majors" className="mb-2 font-sans text-base">{t.majors}</h2>
              <ul>
                {majors.map((m) => {
                  const year = years.filter((n) => tracksForYear(n).some((x) => x.slug === m.slug))[0];
                  return <li key={m.slug}><Link href={`/${lang}/year/${year}/${m.slug}`} className="footer-link"><bdi lang="en">{m.en}</bdi></Link></li>;
                })}
              </ul>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
