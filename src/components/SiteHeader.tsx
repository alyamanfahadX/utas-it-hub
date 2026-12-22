"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import CourseSearch, { type SearchItem } from "@/components/CourseSearch";
import type { Dict, Locale } from "@/lib/i18n";

type Props = { lang: Locale; t: Dict; years: number[]; items: SearchItem[] };

// The path is only known at request time on some routes, so each reader sits in its own Suspense.
function LangLink({ lang, t, path }: { lang: Locale; t: Dict; path: string }) {
  const other = lang === "ar" ? "en" : "ar";
  return (
    <Link href={path.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`)} hrefLang={other} lang={other}
      className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-ink hover:bg-wash">{t.switchLang}</Link>
  );
}
function LangLive(p: { lang: Locale; t: Dict }) { return <LangLink {...p} path={usePathname() ?? `/${p.lang}`} />; }
function LangSwitch(p: { lang: Locale; t: Dict }) {
  return <Suspense fallback={<LangLink {...p} path={`/${p.lang}`} />}><LangLive {...p} /></Suspense>;
}

function YearList({ lang, t, years, path }: Omit<Props, "items"> & { path: string }) {
  return years.map((n) => {
    const href = `/${lang}/year/${n}`;
    const here = path === href || path.startsWith(`${href}/`);
    return (
      <li key={n} className="lg:h-full">
        <Link href={href} aria-current={here ? "page" : undefined}
          className={`relative flex min-h-11 items-center whitespace-nowrap px-3 font-medium lg:h-full ${here ? "text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:bg-ribbon" : "text-soft hover:text-ink"}`}>
          {t.year} {n}
        </Link>
      </li>
    );
  });
}
function YearsLive(p: Omit<Props, "items">) { return <YearList {...p} path={usePathname() ?? ""} />; }
function Years(p: Omit<Props, "items">) {
  return <Suspense fallback={<YearList {...p} path="" />}><YearsLive {...p} /></Suspense>;
}

export default function SiteHeader({ lang, t, years, items }: Props) {
  const [open, setOpen] = useState(false);
  const search = (
    <CourseSearch items={items} lang={lang} label={t.searchLabel} placeholder={t.searchPlaceholder} noResults={t.noResults} yearLabel={t.year} />
  );
  return (
    <header className="z-40 border-b border-line bg-white lg:sticky lg:top-0">
      <div className="page flex flex-wrap items-center gap-x-5 gap-y-3 py-3 lg:h-19 lg:flex-nowrap lg:gap-x-8 lg:py-0">
        <Link href={`/${lang}`} className="flex shrink-0 items-center rounded-lg" onClick={() => setOpen(false)}>
          <Image src="/logo/english-colour.svg" alt="UTAS IT Hub" width={179} height={34} preload className="h-7 w-auto min-[380px]:h-8 sm:h-9" />
        </Link>
        <nav aria-label={t.tracks} className="hidden self-stretch lg:block">
          <ul className="flex h-full gap-1"><Years lang={lang} t={t} years={years} /></ul>
        </nav>
        <div data-header-search className="order-last w-full lg:order-none lg:ms-auto lg:max-w-sm">{search}</div>
        <div data-header-actions className="ms-auto flex items-center gap-1 lg:ms-0">
          <LangSwitch lang={lang} t={t} />
          <Link href={`/${lang}/contribute`} className="btn btn-solid hidden whitespace-nowrap sm:inline-flex">{t.contribute}</Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu"
            className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-wash lg:hidden">{open ? t.close : t.menu}</button>
        </div>
      </div>
      <nav id="site-menu" hidden={!open} aria-label={t.menu} className="page pb-4 lg:hidden"
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
        <ul className="grid grid-cols-2 gap-1 border-t border-line pt-3">
          <Years lang={lang} t={t} years={years} />
        </ul>
        <Link href={`/${lang}/contribute`} className="btn btn-solid mt-3 w-full sm:hidden">{t.contribute}</Link>
      </nav>
    </header>
  );
}
