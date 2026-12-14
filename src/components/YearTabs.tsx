"use client";
import Link from "next/link";
import { useState } from "react";
import TrackIcon from "@/components/TrackIcon";
import { ArrowIcon } from "@/components/icons";
import type { TrackIcon as IconName } from "@/lib/catalog";
import type { Dict, Locale } from "@/lib/i18n";

export type YearTab = {
  n: number; level: string; count: number;
  majors: { slug: string; en: string; icon: IconName; desc: string; count: number }[];
  courses: { code: string; en: string }[];
};

/** Home: pick a year with a segmented control, then a major (or the course list when a year has one major). */
export default function YearTabs({ lang, t, years }: { lang: Locale; t: Dict; years: YearTab[] }) {
  const [sel, setSel] = useState(years[0]?.n ?? 1);
  const y = years.find((x) => x.n === sel) ?? years[0];
  const single = y.majors.length === 1;
  return (
    <div>
      <div role="tablist" aria-label={t.navYears} className="inline-flex rounded-lg bg-slate-100 p-1">
        {years.map((x) => (
          <button key={x.n} role="tab" type="button" aria-selected={x.n === sel} onClick={() => setSel(x.n)}
            className={`rounded-md px-3.5 py-1.5 text-sm transition-colors sm:px-4 ${x.n === sel ? "bg-white font-medium text-slate-900 shadow-[0_1px_2px_rgba(20,20,19,0.08)]" : "text-slate-500 hover:text-slate-900"}`}>
            {t.year} {x.n}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-4">
        <div className="mb-3 flex items-baseline justify-between text-[13px] text-slate-500">
          <span dir="ltr">{y.level}</span>
          <Link href={`/${lang}/year/${y.n}`} className="inline-flex items-center gap-1 hover:text-slate-900">
            {y.count} {t.courses}<ArrowIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
        {single ? (
          <div className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
              <TrackIcon name={y.majors[0].icon} />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900"><bdi>{y.majors[0].en}</bdi></div>
                <div className="truncate text-xs text-slate-500">{y.majors[0].desc}</div>
              </div>
            </div>
            <ul className="grid divide-slate-100 sm:grid-cols-2 sm:[&>li:nth-child(odd)]:border-e sm:[&>li]:border-slate-100 [&>li]:border-b [&>li]:border-slate-100">
              {y.courses.map((c) => (
                <li key={c.code}>
                  <Link href={`/${lang}/course/${c.code}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-slate-50">
                    <span dir="ltr" className="w-20 shrink-0 font-mono text-xs text-slate-500">{c.code}</span>
                    <span dir="ltr" className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 rtl:text-right">{c.en}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {y.majors.map((m) => (
              <Link key={m.slug} href={`/${lang}/year/${y.n}/${m.slug}`} className="card card-hover group flex flex-col p-4">
                <div className="flex items-center justify-between">
                  <TrackIcon name={m.icon} />
                  <span className="text-xs text-slate-400"><span className="font-mono">{m.count}</span> {t.courses}</span>
                </div>
                <h3 className="mt-4 text-[15px] font-semibold leading-snug text-slate-900"><bdi>{m.en}</bdi></h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{m.desc}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
