"use client";
import Link from "next/link";
import { Suspense, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import CourseTile from "@/components/CourseTile";
import CountBadge from "@/components/CountBadge";
import type { ContentCounts } from "@/lib/content";
import type { Dict, Locale } from "@/lib/i18n";

export type PlanCourse = { code: string; en: string; sem: number | null; pre: string[] };
export type PlanYear = { n: number; level: string; courses: Record<string, PlanCourse[]> };
/** Years that offer the same majors share one choice (years 3 and 4). */
export type PlanStage = { years: PlanYear[]; majors: { slug: string; en: string }[] };

/* The student's majors are remembered on their own device. */
const KEY = "utas-it-hub:majors";
let memory = "";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const read = () => { try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; } };
const write = (v: string) => {
  memory = v;
  try { localStorage.setItem(KEY, v); } catch { /* storage blocked: keep it for this visit */ }
  listeners.forEach((fn) => fn());
};
function parse(v: string): Record<string, string> {
  try { return JSON.parse(v || "{}"); } catch { return {}; }
}

export default function PlanBoard({ lang, t, stages, counts, legend }: {
  lang: Locale; t: Dict; stages: PlanStage[]; counts: Promise<ContentCounts>; legend: ReactNode;
}) {
  const saved = parse(useSyncExternalStore(subscribe, read, () => ""));
  const majorOf = (s: PlanStage) => s.majors.find((m) => m.slug === saved[s.years[0].n])?.slug ?? s.majors[0].slug;
  const choice = stages.map(majorOf);
  const [active, setActive] = useState<string | null>(null);
  const choose = (s: PlanStage, slug: string) => { setActive(null); write(JSON.stringify({ ...saved, [s.years[0].n]: slug })); };
  const board = useRef<HTMLDivElement>(null);

  // Every course on the board right now, by code.
  const key = choice.join();
  const shown = useMemo(() => {
    const picks = key.split(",");
    return new Map(stages.flatMap((s, i) => s.years.flatMap((y) => y.courses[picks[i]] ?? [])).map((c) => [c.code, c]));
  }, [stages, key]);

  // The chain behind the active course (all the way back) and what it opens next.
  const { edges, related, before, after } = useMemo(() => {
    const edges: [string, string][] = [];
    const related = new Set<string>();
    const course = active ? shown.get(active) : undefined;
    if (!course) return { edges, related, before: [], after: [] };
    const walk = (c: PlanCourse) => {
      if (related.has(c.code)) return;
      related.add(c.code);
      for (const p of c.pre) { const pc = shown.get(p); if (pc) { edges.push([p, c.code]); walk(pc); } }
    };
    walk(course);
    const after = [...shown.values()].filter((c) => c.pre.includes(course.code));
    for (const c of after) { related.add(c.code); edges.push([course.code, c.code]); }
    return { edges, related, before: course.pre.flatMap((p) => shown.get(p) ?? []), after };
  }, [active, shown]);

  const [paths, setPaths] = useState<string[]>([]);
  useLayoutEffect(() => {
    const root = board.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const rtl = getComputedStyle(root).direction === "rtl";
    const at = (code: string) => root.querySelector(`[data-code="${code}"]`)?.getBoundingClientRect();
    const dir = rtl ? -1 : 1;
    setPaths(edges.flatMap(([from, to]) => {
      const a = at(from), b = at(to);
      if (!a || !b) return [];
      const y1 = a.top + a.height / 2 - box.top, y2 = b.top + b.height / 2 - box.top;
      const x1 = (rtl ? a.left : a.right) - box.left;
      const sameColumn = Math.abs(a.left - b.left) < 4;
      const x2 = (sameColumn ? (rtl ? b.left : b.right) : (rtl ? b.right : b.left)) - box.left;
      const bend = sameColumn ? 26 : Math.max(18, Math.abs(x2 - x1) / 2);
      return [`M${x1} ${y1}C${x1 + dir * bend} ${y1} ${x2 + (sameColumn ? dir : -dir) * bend} ${y2} ${x2} ${y2}`];
    }));
  }, [edges]);

  const codeUnder = (e: React.SyntheticEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-code]")?.dataset.code;
  const names = (list: PlanCourse[]) => list.map((c, i) => <span key={c.code}>{i > 0 && (lang === "ar" ? "، " : ", ")}<bdi lang="en">{c.en}</bdi></span>);
  const current = active ? shown.get(active) : undefined;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        {stages.map((s, i) => s.majors.length > 1 && (
          <fieldset key={s.years[0].n} className="min-w-0 max-lg:w-full max-lg:sm:w-auto max-lg:sm:flex-1">
            <legend className="mb-2 text-sm font-medium">{t.major}{lang === "ar" ? "، " : ", "}{t.year} {s.years.map((y) => y.n).join(` ${t.yearsJoin} `)}</legend>
            <select className="field field-select lg:hidden" value={choice[i]} onChange={(e) => choose(s, e.target.value)}
              aria-label={`${t.major} ${s.years.map((y) => y.n).join(` ${t.yearsJoin} `)}`}>
              {s.majors.map((m) => <option key={m.slug} value={m.slug}>{m.en}</option>)}
            </select>
            <div className="flex flex-wrap gap-1 rounded-xl bg-wash p-1 max-lg:hidden">
              {s.majors.map((m) => (
                <label key={m.slug} className="cursor-pointer">
                  <input type="radio" name={`stage-${i}`} className="peer sr-only" checked={choice[i] === m.slug}
                    onChange={() => choose(s, m.slug)} />
                  <span lang="en" className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium leading-tight text-soft transition-colors hover:text-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{m.en}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {/* Fixed height, so the board never jumps while the sentence changes. */}
      <div className="mt-5 hidden h-12 items-center [@media(hover:hover)]:lg:flex" aria-hidden>
        {current ? (
          <p className="line-clamp-2 text-sm leading-snug">
            <strong lang="en" className="font-bold"><bdi>{current.en}</bdi></strong>{lang === "ar" ? "، " : ". "}
            {before.length ? <>{t.needs}: {names(before)}. </> : <>{t.needsNone}. </>}
            {after.length > 0 && <>{t.opens}: {names(after)}.</>}
          </p>
        ) : <p className="text-sm text-soft">{t.planHint}</p>}
      </div>

      <div ref={board} className="relative mt-6 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:mt-3 xl:grid-cols-4"
        onPointerOver={(e) => { if (e.pointerType === "mouse") { const c = codeUnder(e); if (c) setActive(c); } }}
        onPointerLeave={() => setActive(null)}
        onFocus={(e) => { if ((e.target as HTMLElement).matches(":focus-visible")) setActive(codeUnder(e) ?? null); }}
        onBlur={() => setActive(null)}>
        {stages.flatMap((s, i) => s.years.map((y) => {
          const list = y.courses[choice[i]] ?? [];
          const open = list.some((c) => c.sem === null);
          const half = Math.ceil(list.length / 2);
          const columns = open ? [list.slice(0, half), list.slice(half)] : [1, 2].map((n) => list.filter((c) => c.sem === n));
          return (
            <section key={y.n} aria-labelledby={`year-${y.n}`}>
              <div className="flex items-baseline justify-between gap-3 border-t-2 border-ink pt-3">
                <h2 id={`year-${y.n}`} className="text-xl"><Link href={`/${lang}/year/${y.n}`} className="hover:text-blue">{t.year} {y.n}</Link></h2>
                <p lang="en" className="text-sm text-soft"><bdi>{y.level}</bdi></p>
              </div>
              {open && <p className="mt-3 text-sm text-soft">{t.noSemester}</p>}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {columns.map((col, k) => (
                  <div key={k}>
                    {!open && <h3 className="mb-2 text-sm font-normal text-soft">{t.semester} {k + 1}</h3>}
                    <ul className="grid gap-2">
                      {col.map((c) => (
                        <li key={c.code} className="grid">
                          <CourseTile code={c.code} name={c.en} lang={lang} active={active === c.code} dimmed={active !== null && !related.has(c.code)}
                            badge={<Suspense fallback={null}><CountBadge counts={counts} code={c.code} lang={lang} /></Suspense>} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          );
        }))}
        <svg aria-hidden className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible lg:block">
          <defs>
            <marker id="plan-dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse">
              <circle cx="5" cy="5" r="4" fill="#171c46" stroke="#fff" strokeWidth="1.5" />
            </marker>
          </defs>
          {paths.map((d) => <path key={`w${d}`} d={d} fill="none" stroke="#fff" strokeWidth="6" />)}
          {paths.map((d) => <path key={d} d={d} fill="none" stroke="#171c46" strokeWidth="2.5" markerStart="url(#plan-dot)" markerEnd="url(#plan-dot)" />)}
        </svg>
      </div>
      {legend}
    </div>
  );
}
