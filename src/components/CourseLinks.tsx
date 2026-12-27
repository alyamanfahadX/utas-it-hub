import { Suspense, type CSSProperties } from "react";
import CountBadge from "@/components/CountBadge";
import CourseTile from "@/components/CourseTile";
import DeskEnd from "@/components/DeskEnd";
import { getCourse, prerequisiteCodes, unlockedBy, type Course } from "@/lib/catalog";
import type { ContentCounts } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { tidyName } from "@/lib/format";
import type { Dict, Locale } from "@/lib/i18n";
import { drawWires, type PlanNode } from "@/lib/planMap";

// Drawn in the same units the .links-map styles in globals.css keep to: three columns with room for the wires.
const shape = { width: 1360, col: 360, gapX: 140, row: 84, gapY: 16 };

/** A small cut of the course map around one course: what it needs, and what it opens. */
export default function CourseLinks({ course, lang, t, counts }: { course: Course; lang: Locale; t: Dict; counts: Promise<ContentCounts | null> }) {
  const needs = prerequisiteCodes(course);
  const opens = unlockedBy(course.code).map((c) => c.code);
  const either = course.prerequisites.some((p) => p.includes(" or "));
  if (needs.length + opens.length === 0) return null;

  const height = Math.max(needs.length, opens.length, 1);
  const lists = [needs, [course.code], opens];
  // Each column is centred on the course in the middle.
  const rows = new Map(lists.flatMap((list) => list.map((c, i) => [c, i + (height - list.length) / 2] as const)));
  const nodes: PlanNode[][] = [needs.map((code) => ({ code, pre: [] })), [{ code: course.code, pre: needs }], opens.map((code) => ({ code, pre: [course.code] }))];
  const wires = drawWires(nodes, rows, { ...shape, rtl: lang === "ar" });
  const tall = height * (shape.row + shape.gapY) - shape.gapY;

  const tile = (code: string) => {
    const other = getCourse(code);
    const style = { "--y": rows.get(code) } as CSSProperties;
    return (
      <li key={code} className="grid" style={style}>
        {other ? (
          <CourseTile code={code} name={other.en} lang={lang} size="row"
            badge={<Suspense fallback={null}><CountBadge counts={counts} code={code} lang={lang} /></Suspense>} />
        ) : <span className="notebook flex items-center border-[1.5px] border-dashed border-wire px-3 py-2.5 text-sm text-mist"><bdi lang="en">{code}</bdi></span>}
      </li>
    );
  };

  return (
    <>
      <section aria-labelledby="links" className="page pt-14 sm:pt-20">
        <h2 id="links" className="text-2xl">{t.inPlan}</h2>
        <div className="links-map mt-7" style={{ "--rows": height } as CSSProperties}>
          <section aria-labelledby="needs" className="contents">
            <h3 id="needs" className="links-title">{needs.length ? t.needs : t.needsNone}{either && <span className="block text-sm font-normal text-mist">{t.either}</span>}</h3>
            {needs.length > 0 && <ul className="links-list">{needs.map(tile)}</ul>}
          </section>
          <div className="links-this" style={{ "--y": rows.get(course.code) } as CSSProperties}>
            <span data-fam={familyOf(course.code)} className="notebook flex h-full flex-col justify-center gap-1.5 bg-white px-4 text-ink">
              <span className="text-[0.9375rem] font-bold leading-[1.26]"><bdi lang="en">{tidyName(course.en)}</bdi></span>
              <span dir="ltr" lang="en" className="self-start text-xs leading-none tabular-nums text-soft">{course.code}</span>
            </span>
          </div>
          <section aria-labelledby="opens" className="contents">
            <h3 id="opens" className="links-title links-after">{opens.length ? t.opens : t.opensNone}</h3>
            {opens.length > 0 && <ul className="links-list links-after">{opens.map(tile)}</ul>}
          </section>
          <svg aria-hidden viewBox={`0 0 ${shape.width} ${tall}`} preserveAspectRatio="none" className="links-wires">
            {wires.map((w) => <path key={w.from + w.to} d={w.d} className="wire" />)}
          </svg>
        </div>
      </section>
      <DeskEnd />
    </>
  );
}
