"use client";
import { useEffect, useMemo, useState } from "react";
import type { CourseOption } from "@/components/ContributeForm";
import { formatDate, formatDays, formatNumber } from "@/lib/format";
import type { Dict, Locale } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

const metrics = ["visitors", "opens", "downloads", "quizzes"] as const;
type Metric = (typeof metrics)[number];
type Point = { first: string; last: string } & Record<Metric, number>;
type Stats = {
  /** The first day with a count, or null before the first visit. */
  since: string | null;
  totals: Record<Metric, number>;
  series: Point[];
  files: { id: string; title: string; course_code: string; opens: number; downloads: number }[];
  quizzes: { id: string; title: string; course_code: string; starts: number; finishes: number }[];
  courses: { code: string; visits: number; empty: boolean }[];
};
const periods = [7, 30, 90, "all"] as const;
type Period = (typeof periods)[number];

/** Who uses the site, and what they use. The counting itself is in src/lib/usage.ts. */
export default function UsageStats({ t, lang, courses }: { t: Dict; lang: Locale; courses: CourseOption[] }) {
  const [period, setPeriod] = useState<Period>(30);
  const [metric, setMetric] = useState<Metric>("visitors");
  const [answer, setAnswer] = useState<{ period: Period; stats: Stats | null } | null>(null);
  const names = useMemo(() => new Map(courses.map((c) => [c.code, c.label])), [courses]);

  useEffect(() => {
    let active = true;
    supabase.rpc("usage_stats", { p_days: period === "all" ? null : period })
      .then(({ data, error }) => { if (active) setAnswer({ period, stats: error ? null : (data as Stats) }); });
    return () => { active = false; };
  }, [period]);

  const stats = answer?.stats;
  const inCourse = (code: string) => <><bdi lang="en">{code}</bdi> <bdi lang="en">{names.get(code)}</bdi></>;
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl">{t.tabStats}</h2>
        <div role="group" aria-label={t.statsPeriod} className="choices max-sm:w-full">
          {periods.map((p) => <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className="choice max-sm:flex-1 max-sm:whitespace-nowrap max-sm:px-3 max-sm:text-sm">{t.statsPeriods[p]}</button>)}
        </div>
      </div>
      {!answer ? <p className="mt-6 text-soft">{t.loading}</p> : !stats ? <p role="alert" className="mt-6 rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.error}</p> : (
        // A new period keeps the old numbers in place, faded, until the new ones arrive.
        <div aria-busy={answer.period !== period} className={`transition-opacity ${answer.period === period ? "" : "opacity-50"}`}>
          {!stats.since && <p className="mt-6 rounded-xl bg-wash p-5 font-medium">{t.statsEmpty}</p>}
          <div role="group" aria-label={t.tabStats} className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {metrics.map((m) => (
              <button key={m} type="button" aria-pressed={metric === m} onClick={() => setMetric(m)}
                className="rounded-xl border-2 border-line bg-white p-4 text-start transition-colors hover:border-line-2 aria-pressed:border-ink sm:p-5">
                <span className="block text-soft">{t.statNames[m]}</span>
                <span className="mt-1 block text-3xl font-bold leading-tight">{formatNumber(stats.totals[m], lang)}</span>
              </button>
            ))}
          </div>
          <Columns key={answer.period} points={stats.series} metric={metric} t={t} lang={lang} />
          <p className="mt-6 max-w-3xl text-sm text-soft">{t.statsHint}{stats.since && <> {t.statsSince.replace("{date}", formatDate(stats.since, lang))}</>}</p>
          <div className="mt-12 grid items-start gap-x-14 gap-y-12 lg:grid-cols-2">
            <div className="space-y-12">
              <Ranking title={t.statsFiles} heads={[t.file, t.statsOpened, t.statsDownloaded]} t={t} lang={lang}
                rows={stats.files.map((f) => ({ id: f.id, name: <bdi>{f.title}</bdi>, note: inCourse(f.course_code), values: [f.opens, f.downloads] }))} />
              <Ranking title={t.tabQuizzes} heads={[t.quiz, t.statsStarted, t.statsFinished]} t={t} lang={lang}
                rows={stats.quizzes.map((q) => ({ id: q.id, name: <bdi>{q.title}</bdi>, note: inCourse(q.course_code), values: [q.starts, q.finishes] }))} />
            </div>
            <Ranking title={t.statsCourses} heads={[t.course, t.statsVisits]} hint={stats.courses.some((c) => c.empty) ? t.statsCoursesNote : undefined} t={t} lang={lang}
              rows={stats.courses.map((c) => ({
                id: c.code, name: <bdi lang="en">{names.get(c.code) ?? c.code}</bdi>, note: <bdi lang="en">{c.code}</bdi>, values: [c.visits],
                mark: c.empty && <span className="whitespace-nowrap rounded-md bg-ribbon px-2 py-0.5 text-xs font-medium">{t.statsNoContent}</span>,
              }))} />
          </div>
        </div>
      )}
    </section>
  );
}

/** The top of the scale: the next round number (1, 2, 4 or 5 times a power of ten) that halves into whole numbers. */
function roundUp(max: number) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return Math.max([1, 2, 4, 5, 10].map((n) => n * unit).find((n) => n >= max && n % 2 === 0) ?? unit * 10, 4);
}

/** One number over time. Point at a column, or use the arrow keys, to read it. */
function Columns({ points, metric, t, lang }: { points: Point[]; metric: Metric; t: Dict; lang: Locale }) {
  const [at, setAt] = useState<number | null>(null);
  const top = roundUp(Math.max(...points.map((p) => p[metric])));
  const tallest = points.findIndex((p) => p[metric] > 0 && p[metric] === Math.max(...points.map((x) => x[metric])));
  const last = points.length - 1;
  const shown = at === null ? null : points[at];
  const place = (i: number) => ((i + 0.5) / points.length) * 100;

  function onKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    const forward = getComputedStyle(e.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    if (e.key === "Escape") return setAt(null);
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setAt((i) => i === null ? last : Math.min(last, Math.max(0, i + (e.key === forward ? 1 : -1))));
  }

  return (
    <figure className="mt-8">
      <figcaption className="font-medium">{t.statNames[metric]}</figcaption>
      <div className="mt-10 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-sm text-soft">
        <div aria-hidden className="flex h-56 flex-col justify-between text-end tabular-nums">
          {[top, top / 2, 0].map((n) => <span key={n} className="-my-3 leading-6">{formatNumber(n, lang)}</span>)}
        </div>
        <div tabIndex={0} role="group" aria-label={t.statNames[metric]} onKeyDown={onKeyDown} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)} className="relative h-56 rounded-sm">
          <div aria-hidden className="absolute inset-0 flex flex-col justify-between">{[0, 1, 2].map((n) => <span key={n} className={`h-px ${n === 2 ? "bg-line-2" : "bg-line"}`} />)}</div>
          <div aria-hidden className="absolute inset-0 flex">
            {points.map((p, i) => (
              <div key={p.first} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className="flex min-w-0 flex-1 items-end justify-center px-px">
                <span className={`w-full max-w-6 rounded-t-[4px] transition-colors ${at === i ? "bg-ink" : "bg-blue"}`} style={{ height: `${(p[metric] / top) * 100}%` }} />
              </div>
            ))}
          </div>
          {at === null && tallest >= 0 && (
            <span aria-hidden className="pointer-events-none absolute w-0" style={{ insetInlineStart: `${place(tallest)}%`, bottom: `${(points[tallest][metric] / top) * 100}%` }}>
              <span className="flex w-20 -translate-x-1/2 justify-center font-medium leading-6 text-ink rtl:translate-x-1/2">{formatNumber(points[tallest][metric], lang)}</span>
            </span>
          )}
          <div role="status" className="pointer-events-none">
            {shown && (
              // Slides along with its column, but its edges never leave the chart.
              <div className="absolute flex w-full max-w-full" style={{ bottom: `calc(${(shown[metric] / top) * 100}% + 8px)`, insetInlineStart: 0 }}>
                <span style={{ flexGrow: place(at!) }} className="basis-0" />
                <span className="shrink-0 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-center text-white"><b className="block text-base leading-snug">{formatNumber(shown[metric], lang)}</b><span className="text-haze">{formatDays(shown.first, shown.last, lang)}</span></span>
                <span style={{ flexGrow: 100 - place(at!) }} className="basis-0" />
              </div>
            )}
          </div>
        </div>
        <div aria-hidden className="col-start-2 mt-2 flex justify-between gap-3">
          {[...new Set([0, Math.round(last / 2), last])].map((i) => <span key={i}>{formatDays(points[i].first, points[i].first, lang)}</span>)}
        </div>
      </div>
      <details className="mt-4">
        <summary className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{t.statsTable}</summary>
        <div className="mt-2 max-h-96 overflow-auto">
          <table className="w-full max-w-3xl text-sm">
            <thead className="sticky top-0 bg-white text-soft"><tr className="border-b border-line-2">
              <th scope="col" className="py-2 text-start font-medium">{t.statsDate}</th>
              {metrics.map((m) => <th key={m} scope="col" className="py-2 ps-4 text-right font-medium">{t.statNames[m]}</th>)}
            </tr></thead>
            <tbody>{[...points].reverse().map((p) => (
              <tr key={p.first} className="border-b border-line">
                <th scope="row" className="py-2 text-start font-normal">{formatDays(p.first, p.last, lang)}</th>
                {metrics.map((m) => <td key={m} className="py-2 ps-4 text-right tabular-nums">{formatNumber(p[m], lang)}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const FIRST = 10;
type Row = { id: string; name: React.ReactNode; note: React.ReactNode; values: number[]; mark?: React.ReactNode };

function Ranking({ title, heads, hint, rows, t, lang }: { title: string; heads: string[]; hint?: string; rows: Row[]; t: Dict; lang: Locale }) {
  const [all, setAll] = useState(false);
  return (
    <section className="min-w-0 border-t-2 border-ink pt-4">
      <h3 className="text-lg">{title}</h3>
      {hint && <p className="mt-1 text-sm text-soft">{hint}</p>}
      {rows.length === 0 ? <p className="mt-3 text-soft">{t.statsNone}</p> : (
        <table className="mt-2 w-full">
          <thead className="text-sm text-soft"><tr className="border-b border-line-2">
            {heads.map((h, i) => <th key={h} scope="col" className={`py-2 font-medium ${i ? "w-px whitespace-nowrap ps-5 text-right" : "text-start"}`}>{h}</th>)}
          </tr></thead>
          <tbody>
            {(all ? rows : rows.slice(0, FIRST)).map((r) => (
              <tr key={r.id} className="border-b border-line">
                <th scope="row" className="py-3 text-start font-normal">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium leading-snug [overflow-wrap:anywhere]">{r.name}{r.mark}</span>
                  <span className="block text-sm text-soft">{r.note}</span>
                </th>
                {r.values.map((v, i) => <td key={i} className="py-3 ps-5 text-right text-lg font-medium tabular-nums">{formatNumber(v, lang)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!all && rows.length > FIRST && <button type="button" onClick={() => setAll(true)} className="btn btn-line btn-small mt-4">{t.showAll} ({formatNumber(rows.length, lang)})</button>}
    </section>
  );
}
