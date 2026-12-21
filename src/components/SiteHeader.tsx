"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import CourseSearch, { type SearchItem } from "@/components/CourseSearch";
import { LogoMark } from "@/components/Logo";
import type { Dict, Locale } from "@/lib/i18n";

type Props = { lang: Locale; t: Dict; years: number[]; items: SearchItem[] };

// The path is only known at request time on some routes, so each reader sits in its own Suspense.
function LangLink({ lang, t, path }: { lang: Locale; t: Dict; path: string }) {
  const other = lang === "ar" ? "en" : "ar";
  return (
    <Link href={path.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`)} hrefLang={other} lang={other}
      className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-ink hover:bg-wash">{t.switchLang}</Link>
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
      <li key={n}>
        <Link href={href} aria-current={here ? "page" : undefined}
          className={`flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 font-semibold ${here ? "bg-ink text-white" : "text-ink hover:bg-wash"}`}>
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
    <header className="border-b-[1.5px] border-line bg-white">
      <div className="page flex flex-wrap items-center gap-x-5 gap-y-3 py-3 lg:flex-nowrap">
        <Link href={`/${lang}`} className="flex items-center gap-2.5 rounded-lg" onClick={() => setOpen(false)}>
          <LogoMark />
          <span dir="ltr" lang="en" className="whitespace-nowrap text-[1.375rem] font-bold leading-none">UTAS IT Hub</span>
        </Link>
        <nav aria-label={t.tracks} className="hidden lg:block">
          <ul className="flex gap-1"><Years lang={lang} t={t} years={years} /></ul>
        </nav>
        <div className="order-last w-full lg:order-none lg:ms-auto lg:max-w-md">{search}</div>
        <div className="ms-auto flex items-center gap-1 lg:ms-0">
          <LangSwitch lang={lang} t={t} />
          <Link href={`/${lang}/contribute`} className="btn btn-solid hidden whitespace-nowrap sm:inline-flex">{t.contribute}</Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu"
            className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold hover:bg-wash lg:hidden">{open ? t.close : t.menu}</button>
        </div>
      </div>
      <nav id="site-menu" hidden={!open} aria-label={t.menu} className="page pb-4 lg:hidden"
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
        <ul className="grid grid-cols-2 gap-1 border-t-[1.5px] border-line pt-3">
          <Years lang={lang} t={t} years={years} />
        </ul>
        <Link href={`/${lang}/contribute`} className="btn btn-solid mt-3 w-full sm:hidden">{t.contribute}</Link>
      </nav>
    </header>
  );
}
