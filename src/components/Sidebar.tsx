"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { UploadIcon } from "@/components/icons";
import type { Dict, Locale } from "@/lib/i18n";

export type NavYear = { n: number; level: string; count: number; majors: { slug: string; en: string }[] };

function Logo({ lang }: { lang: Locale }) {
  return (
    <Link href={`/${lang}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 font-mono text-[11px] font-semibold text-white">IT</span>
      <span dir="ltr" className="text-[15px] font-semibold tracking-tight">UTAS IT Hub</span>
    </Link>
  );
}

/** Same page in the other language. */
type LangProps = { lang: Locale; label: string; className?: string };
export function LangSwitch(props: LangProps) {
  return <Suspense fallback={<LangLink {...props} path={`/${props.lang}`} />}><LangSwitchLive {...props} /></Suspense>;
}
function LangSwitchLive(props: LangProps) {
  return <LangLink {...props} path={usePathname() ?? `/${props.lang}`} />;
}
function LangLink({ lang, label, className = "", path }: LangProps & { path: string }) {
  const other = lang === "ar" ? "en" : "ar";
  const href = path.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`);
  return <Link href={href} hrefLang={other} className={`btn btn-ghost px-3 py-1.5 text-[13px] ${className}`}>{label}</Link>;
}

type NavProps = { lang: Locale; t: Dict; years: NavYear[] };
function NavLinks(props: NavProps) {
  return <Suspense fallback={<NavList {...props} path="" />}><NavLinksLive {...props} /></Suspense>;
}
function NavLinksLive(props: NavProps) {
  return <NavList {...props} path={usePathname() ?? ""} />;
}
function NavList({ lang, t, years, path }: NavProps & { path: string }) {
  const item = (active: boolean) =>
    `flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${active ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`;
  return (
    <nav className="flex flex-col gap-0.5" aria-label={t.menu}>
      <Link href={`/${lang}`} className={item(path === `/${lang}`)}>{t.navHome}</Link>
      <Link href={`/${lang}/contribute`} className={item(path.startsWith(`/${lang}/contribute`))}>{t.contribute}</Link>
      <div className="px-2.5 pb-1.5 pt-5 text-xs font-medium text-slate-400">{t.navYears}</div>
      {years.map((y) => {
        const base = `/${lang}/year/${y.n}`;
        const active = path === base || path.startsWith(`${base}/`);
        return (
          <div key={y.n}>
            <Link href={base} className={item(path === base)}>
              <span>{t.year} {y.n}</span>
              <span className="font-mono text-xs text-slate-400">{y.count}</span>
            </Link>
            {active && y.majors.length > 1 && (
              <div className="my-1 ms-3 flex flex-col gap-0.5 border-s border-slate-200 ps-2">
                {y.majors.map((m) => {
                  const href = `${base}/${m.slug}`;
                  return (
                    <Link key={m.slug} href={href} dir="ltr"
                      className={`truncate rounded-md px-2 py-1.5 text-[13px] rtl:text-right ${path === href ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500 hover:text-slate-900"}`}>
                      {m.en}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function ContributeCard({ lang, t }: { lang: Locale; t: Dict }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3.5">
      <div className="text-sm font-medium text-slate-900">{t.ctaTitle}</div>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{t.ctaText}</p>
      <Link href={`/${lang}/contribute`} className="btn btn-primary mt-3 w-full">
        <UploadIcon className="h-4 w-4" />{t.contribute}
      </Link>
    </div>
  );
}

export default function Sidebar({ lang, t, years }: { lang: Locale; t: Dict; years: NavYear[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-4 border-e border-slate-200 bg-white px-3 py-4 lg:flex">
        <Logo lang={lang} />
        <div className="flex-1 overflow-y-auto"><NavLinks lang={lang} t={t} years={years} /></div>
        <ContributeCard lang={lang} t={t} />
        <LangSwitch lang={lang} label={t.switchLang} className="w-full" />
      </aside>

      {/* Mobile */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-3 backdrop-blur lg:hidden">
        <Logo lang={lang} />
        <div className="flex items-center gap-2">
          <LangSwitch lang={lang} label={t.switchLang} />
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t.menu}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </header>
      {open && (
        <div onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }} className="fixed inset-x-0 bottom-0 top-14 z-30 flex flex-col gap-4 overflow-y-auto bg-white px-3 py-4 lg:hidden">
          <NavLinks lang={lang} t={t} years={years} />
          <ContributeCard lang={lang} t={t} />
        </div>
      )}
    </>
  );
}
