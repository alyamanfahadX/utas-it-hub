"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState, ViewTransition } from "react";
import CourseSearch, { type SearchItem } from "@/components/CourseSearch";
import { CrossIcon, MenuIcon, SearchIcon } from "@/components/icons";
import YearBook from "@/components/YearBook";
import type { Dict, Locale } from "@/lib/i18n";
import { yearMove } from "@/lib/motion";

type Props = { lang: Locale; t: Dict; years: number[]; items: SearchItem[] };

// The path is only known at request time on some routes, so each reader sits in its own Suspense.
function LangLink({ lang, t, path, className }: { lang: Locale; t: Dict; path: string; className: string }) {
  const other = lang === "ar" ? "en" : "ar";
  return <Link href={path.replace(/^\/(ar|en)(?=[/?]|$)/, `/${other}`)} hrefLang={other} lang={other} className={className}>{t.switchLang}</Link>;
}
function LangLive(p: Omit<Parameters<typeof LangLink>[0], "path">) {
  const path = usePathname() ?? `/${p.lang}`;
  const query = useSearchParams().toString();
  return <LangLink {...p} path={query ? `${path}?${query}` : path} />;
}
function LangSwitch(p: Omit<Parameters<typeof LangLink>[0], "path">) {
  return <Suspense fallback={<LangLink {...p} path={`/${p.lang}`} />}><LangLive {...p} /></Suspense>;
}

/** Leaves out what is inside it on the home page, which has its own, bigger search. */
function OffHome({ children }: { children: React.ReactNode }) { return /^\/\w+\/?$/.test(usePathname() ?? "") ? null : children; }
function AwayFromHome({ children }: { children: React.ReactNode }) { return <Suspense fallback={children}><OffHome>{children}</OffHome></Suspense>; }

const yearIn = (path: string) => Number(path.match(/^\/\w+\/year\/(\d)/)?.[1]) || null;

/** The years across the header. The ribbon marks the one you are in, and moves along when you change it. */
function YearLinks({ lang, t, years, path }: Omit<Props, "items"> & { path: string }) {
  const here = yearIn(path);
  return years.map((n) => (
    <li key={n} className="relative h-full">
      {here === n && (
        <ViewTransition name="here" share="here" enter="here" exit="here" default="none">
          <span aria-hidden className="ribbon absolute left-1/2 top-0 h-5 w-3.5 -translate-x-1/2 [--notch:4px]" />
        </ViewTransition>
      )}
      <Link href={`/${lang}/year/${n}`} transitionTypes={yearMove(here, n)} aria-current={here === n ? "page" : undefined}
        className={`flex h-full items-center whitespace-nowrap px-3.5 font-medium transition-colors ${here === n ? "text-white" : "text-haze hover:text-white"}`}>
        {t.year} {n}
      </Link>
    </li>
  ));
}
function YearsLive(p: Omit<Props, "items">) { return <YearLinks {...p} path={usePathname() ?? ""} />; }

export default function SiteHeader({ lang, t, years, items }: Props) {
  // One drawer at a time under the header on small screens.
  const [drawer, setDrawer] = useState<"menu" | "search" | null>(null);
  const toggle = (which: "menu" | "search") => setDrawer(drawer === which ? null : which);
  const close = () => setDrawer(null);
  const search = (autoFocus = false) => (
    <CourseSearch items={items} lang={lang} label={t.searchLabel} placeholder={t.searchPlaceholder} noResults={t.noResults} yearLabel={t.year} autoFocus={autoFocus} onGo={close} />
  );
  const icon = "inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-ink-2";
  return (
    <header className="relative z-40 border-b border-ink-3 bg-ink [view-transition-name:site-header] lg:sticky lg:top-0">
      <div className="page flex h-16 items-center gap-x-1 sm:gap-x-2 lg:h-19 lg:gap-x-6">
        <Link href={`/${lang}`} className="flex shrink-0 items-center rounded-lg" onClick={close}>
          <Image src="/logo/english-reverse.svg" alt="UTAS IT Hub" width={179} height={34} preload className="h-7 w-auto min-[380px]:h-8 lg:h-9" />
        </Link>
        <nav aria-label={t.tracks} className="hidden self-stretch lg:block">
          <ul className="flex h-full">
            <Suspense fallback={<YearLinks lang={lang} t={t} years={years} path="" />}><YearsLive lang={lang} t={t} years={years} /></Suspense>
          </ul>
        </nav>
        {/* The field needs room next to the years. Until there is some, it opens under the header. */}
        <div className="flex flex-1 justify-end text-ink max-xl:hidden"><AwayFromHome><div className="w-full max-w-sm">{search()}</div></AwayFromHome></div>
        <div className="flex items-center gap-x-1 max-xl:ms-auto lg:gap-x-3">
          <AwayFromHome>
            <button type="button" onClick={() => toggle("search")} aria-expanded={drawer === "search"} aria-controls="site-search" aria-label={t.searchLabel} className={`${icon} xl:hidden`}>
              {drawer === "search" ? <CrossIcon /> : <SearchIcon />}
            </button>
          </AwayFromHome>
          <LangSwitch lang={lang} t={t} className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-haze transition-colors hover:text-white max-[359px]:hidden" />
          <Link href={`/${lang}/contribute`} className="btn btn-give hidden whitespace-nowrap sm:inline-flex">{t.contribute}</Link>
          <button type="button" onClick={() => toggle("menu")} aria-expanded={drawer === "menu"} aria-controls="site-menu" aria-label={drawer === "menu" ? t.close : t.menu} className={`${icon} lg:hidden`}>
            {drawer === "menu" ? <CrossIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>
      <div id="site-search" hidden={drawer !== "search"} className="page open-down pb-4 text-ink xl:hidden">{drawer === "search" && search(true)}</div>
      <nav id="site-menu" hidden={drawer !== "menu"} aria-label={t.menu} className="page open-down pb-6 pt-2 lg:hidden"
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}>
        <ul className="grid grid-cols-4 gap-3 sm:gap-5">
          {years.map((n, i) => (
            <li key={n}>
              <Link href={`/${lang}/year/${n}`} className="group/book block text-center text-sm font-medium">
                <YearBook n={n} order={i / 2} /><span className="mt-3 block">{t.year} {n}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex gap-2 sm:hidden">
          <Link href={`/${lang}/contribute`} className="btn btn-give flex-1">{t.contribute}</Link>
          <LangSwitch lang={lang} t={t} className="btn btn-desk min-[360px]:hidden" />
        </div>
      </nav>
    </header>
  );
}
