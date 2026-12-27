"use client";
import Link from "next/link";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import BlockNumber from "@/components/BlockNumber";
import CountBadge from "@/components/CountBadge";
import CourseTile from "@/components/CourseTile";
import type { ContentCounts } from "@/lib/content";
import { families, familyOf, type Family } from "@/lib/family";
import type { Dict, Locale } from "@/lib/i18n";
import { drawWires, placeRows, type Wire } from "@/lib/planMap";

export type PlanCourse = { code: string; en: string; sem: number | null; pre: string[] };
export type PlanYear = { n: number; courses: Record<string, PlanCourse[]> };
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

/** The two halves of a year. Where the plan sets no semester, what builds on another course of that year goes second. */
function halves(list: PlanCourse[]): PlanCourse[][] {
  if (list.every((c) => c.sem !== null)) return [1, 2].map((n) => list.filter((c) => c.sem === n));
  const codes = new Set(list.map((c) => c.code));
  const later = list.filter((c) => c.pre.some((p) => codes.has(p)));
  const first = list.filter((c) => !later.includes(c));
  while (first.length > later.length + 1) later.unshift(first.pop()!);
  return [first, later];
}

// Sizes the wires are drawn in. The .map styles in globals.css keep to the same proportions.
const ROWS = 6;
const shape = { width: 1360, gapX: 28, col: (1360 - 7 * 28) / 8, row: 108, gapY: 16 };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

export default function PlanMap({ lang, t, stages, counts }: { lang: Locale; t: Dict; stages: PlanStage[]; counts: Promise<ContentCounts | null> }) {
  const saved = parse(useSyncExternalStore(subscribe, read, () => ""));
  const key = stages.map((s) => s.majors.find((m) => m.slug === saved[s.years[0].n])?.slug ?? s.majors[0].slug).join();
  const years = useMemo(() => {
    const picks = key.split(",");
    return stages.flatMap((s, i) => s.years.map((y) => ({ n: y.n, stage: s, major: picks[i], halves: halves(y.courses[picks[i]] ?? []) })));
  }, [stages, key]);

  const { shown, rows, wires } = useMemo(() => {
    const columns = years.flatMap((y) => y.halves);
    const starts = years.flatMap((y, i) => (y.stage === years[i - 1]?.stage ? [] : [i * 2]));
    const rows = placeRows(columns, starts);
    const col = new Map(columns.flatMap((c, i) => c.map((x) => [x.code, i] as const)));
    const wires = drawWires(columns, rows, { ...shape, rtl: lang === "ar" }).map((w) => ({ ...w, col: col.get(w.from)! }));
    return { shown: new Map(columns.flat().map((c) => [c.code, c])), rows, wires };
  }, [years, lang]);

  const [active, setActive] = useState<string | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const current = active ? shown.get(active) : undefined;

  // Everything the active course needs, all the way back, and what it opens next.
  const { lit, live } = useMemo(() => {
    if (!current) return { lit: null, live: [] };
    const lit = new Set([current.code]);
    const live = new Set<Wire & { col: number }>();
    const back = (code: string) => {
      for (const w of wires) if (w.to === code && !live.has(w)) { live.add(w); lit.add(w.from); back(w.from); }
    };
    back(current.code);
    for (const w of wires) if (w.from === current.code) { live.add(w); lit.add(w.to); }
    const steps = [...new Set([...live].map((w) => w.col))].sort((a, b) => a - b);
    return { lit, live: [...live].map((w) => ({ ...w, step: steps.indexOf(w.col) })) };
  }, [current, wires]);
  const isFaded = (code: string) => (lit ? !lit.has(code) : family !== null && familyOf(code) !== family);

  const board = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const spots = useRef<Map<string, DOMRect> | null>(null);
  const measure = () => {
    const box = board.current!.getBoundingClientRect();
    return new Map([...board.current!.querySelectorAll<HTMLElement>("[data-code]")].map((el) => {
      const r = el.getBoundingClientRect();
      return [el.dataset.code!, new DOMRect(r.x - box.x, r.y - box.y, r.width, r.height)] as const;
    }));
  };
  const choose = (s: PlanStage, slug: string) => {
    spots.current = calm() ? null : measure();
    setActive(null);
    write(JSON.stringify({ ...saved, [s.years[0].n]: slug }));
  };

  // Next.js keeps a page you leave, only hidden. The course that was pointed at shouldn't still be lit when you come back.
  useLayoutEffect(() => () => setActive(null), []);

  // A new major: the courses it shares with the last one slide to their new place, and the rest settle in.
  useLayoutEffect(() => {
    const before = spots.current;
    spots.current = null;
    if (!before) return;
    if (drawing.current) drawing.current.dataset.draw = "swap";
    const after = measure();
    for (const el of board.current!.querySelectorAll<HTMLElement>("[data-code]")) {
      const a = before.get(el.dataset.code!), b = after.get(el.dataset.code!)!;
      if (!a) el.animate([{ opacity: 0, transform: "scale(0.94)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 90, easing: "ease-out", fill: "backwards" });
      else if (a.x !== b.x || a.y !== b.y) el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
    }
  }, [key]);

  // The first time the map scrolls into view, its wires are drawn from the first semester to the last.
  useEffect(() => {
    const svg = drawing.current;
    if (!svg || calm() || svg.getBoundingClientRect().top < innerHeight * 0.85) return;
    svg.dataset.draw = "wait";
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      svg.dataset.draw = "go";
      seen.disconnect();
    }, { rootMargin: "0px 0px -22% 0px" });
    seen.observe(svg);
    return () => { seen.disconnect(); delete svg.dataset.draw; };
  }, []);

  const codeUnder = (e: React.SyntheticEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-code]")?.dataset.code ?? null;
  const names = (list: PlanCourse[]) => list.map((c, i) => <span key={c.code}>{i > 0 && t.listJoin}<bdi lang="en">{c.en}</bdi></span>);
  const before = current?.pre.flatMap((p) => shown.get(p) ?? []) ?? [];
  const after = current ? [...shown.values()].filter((c) => c.pre.includes(current.code)) : [];
  const legend = (
    <ul className="flex flex-wrap items-center gap-x-1 gap-y-1" aria-label={t.coverKey}>
      {families.map((f) => (
        <li key={f.key} data-fam={f.key}>
          <button type="button" aria-pressed={family === f.key} onClick={() => setFamily(family === f.key ? null : f.key)}
            className={`flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm leading-tight transition-colors hover:bg-ink-3 hover:text-white ${family === f.key ? "bg-ink-3 text-white" : "text-haze"}`}>
            <span className="h-4 w-3 rounded-e-[4px] rounded-s-[1px] bg-cover" aria-hidden /><bdi lang="en">{f.label}</bdi>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="map">
      <div className="page">
        <h2 id="map" className="text-3xl">{t.mapTitle}</h2>
        <p className="mt-2 max-w-3xl text-mist">{t.keyRibbon} <span className="hidden [@media(hover:hover)]:inline">{t.planHint}</span></p>
      </div>
      {/* The tabs and the status bar stick inside this box, so they only show along with the map. */}
      <div>
        <YearTabs years={years.map((y) => y.n)} board={board} t={t} />
        <div className="map-scroll mt-4 lg:mt-9">
          <div ref={board} className="map" style={{ "--rows": Math.max(ROWS, ...[...rows.values()].map((r) => r + 1)) } as CSSProperties}
            onPointerOver={(e) => { if (e.pointerType === "mouse") { const c = codeUnder(e); if (c) setActive(c); } }}
            onPointerLeave={() => setActive(null)}
            onFocus={(e) => { if ((e.target as HTMLElement).matches(":focus-visible")) setActive(codeUnder(e)); }}
            onBlur={() => setActive(null)}>
            <svg key={key} ref={drawing} aria-hidden preserveAspectRatio="none" className={`map-wires ${lit || family ? "wires-faded" : ""}`}
              viewBox={`0 0 ${shape.width} ${ROWS * (shape.row + shape.gapY) - shape.gapY}`}>
              {wires.map((w) => <path key={w.from + w.to} d={w.d} pathLength={1} className="wire" style={at(w.col * 60)} />)}
              {live.map((w) => <path key={`${active}${w.from}${w.to}`} d={w.d} pathLength={1} className="wire-live" style={at(w.step * 80)} />)}
            </svg>
            {years.map((y) => {
              const open = y.halves.flat().some((c) => c.sem === null);
              return (
                <section key={y.n} data-year={y.n} aria-labelledby={`map-${y.n}`} className="map-year">
                  <div className="flex h-[3.25rem] items-center gap-3 border-t-2 border-white">
                    <h3 id={`map-${y.n}`}><Link href={`/${lang}/year/${y.n}`} className="block py-2"><BlockNumber value={y.n} className="h-6" /><span className="sr-only">{t.year} {y.n}</span></Link></h3>
                    {y.stage.majors.length > 1 ? (
                      <select value={y.major} onChange={(e) => choose(y.stage, e.target.value)} lang="en" aria-label={`${t.major}${t.listJoin}${t.year} ${y.n}`}
                        className="desk-select h-9 min-w-0 flex-1 truncate rounded-lg border-[1.5px] border-wire ps-3 text-sm font-medium hover:border-white">
                        {y.stage.majors.map((m) => <option key={m.slug} value={m.slug}>{m.en}</option>)}
                      </select>
                    ) : <p lang="en" className="ps-1 text-sm font-medium"><bdi>{y.stage.majors[0].en}</bdi></p>}
                  </div>
                  {open ? <p className="h-8 pt-1 text-sm leading-tight text-mist">{t.noSemester}</p>
                    : <div className="map-cols h-8 pt-1 text-sm leading-tight text-mist">{[1, 2].map((n) => <h4 key={n}>{t.semester} {n}</h4>)}</div>}
                  <div className="map-cols">
                    {y.halves.map((half, k) => (
                      <ul key={k} className="map-list" aria-label={open ? undefined : `${t.semester} ${k + 1}`}>
                        {half.toSorted((a, b) => rows.get(a.code)! - rows.get(b.code)!).map((c) => (
                          <li key={c.code} className="grid" style={{ gridRow: rows.get(c.code)! + 1 }}>
                            <CourseTile code={c.code} name={c.en} lang={lang} active={active === c.code} faded={isFaded(c.code)}
                              badge={<Suspense fallback={null}><CountBadge counts={counts} code={c.code} lang={lang} /></Suspense>} />
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        {/* Reads like a status bar: what the colours mean, until you point at a course. */}
        <div className="page mt-6 xl:hidden">{legend}</div>
        <div className="sticky bottom-0 z-20 mt-8 hidden border-t border-ink-3 bg-ink xl:block">
          <div className="page flex h-13 items-center">
            {current ? (
              <p aria-hidden className="truncate text-sm text-haze">
                <strong lang="en" className="text-white"><bdi>{current.en}</bdi></strong>
                <span className="ms-6">{before.length ? <>{t.needs}: {names(before)}</> : t.needsNone}</span>
                {after.length > 0 && <span className="ms-6">{t.opens}: {names(after)}</span>}
              </p>
            ) : <div className="-ms-2.5">{legend}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Small screens show one year at a time: these jump between them, and follow along as the map is swiped. */
function YearTabs({ years, board, t }: { years: number[]; board: React.RefObject<HTMLDivElement | null>; t: Dict }) {
  const [here, setHere] = useState(years[0]);
  const list = years.join();
  useEffect(() => {
    const root = board.current;
    if (!root) return;
    const share = new Map<string, number>();
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) share.set((e.target as HTMLElement).dataset.year!, e.intersectionRatio);
      const [best] = [...share].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]));
      setHere(Number(best[0]));
    }, { root: root.parentElement, threshold: [0, 0.25, 0.5, 0.75, 1] });
    root.querySelectorAll("[data-year]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [board, list]);
  const go = (n: number) => board.current?.querySelector(`[data-year="${n}"]`)?.scrollIntoView({ behavior: calm() ? "instant" : "smooth", block: "nearest", inline: "start" });
  return (
    <div className="sticky top-0 z-20 mt-6 border-b border-ink-3 bg-ink lg:hidden">
      <div className="page flex gap-1 py-2">
        {years.map((n) => (
          <button key={n} type="button" onClick={() => go(n)} aria-current={here === n ? "true" : undefined}
            className={`min-h-11 flex-1 rounded-lg text-sm font-medium transition-colors ${here === n ? "bg-white text-ink" : "text-haze"}`}>{t.year} {n}</button>
        ))}
      </div>
    </div>
  );
}
