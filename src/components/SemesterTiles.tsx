import { Suspense } from "react";
import CountBadge from "@/components/CountBadge";
import CourseTile from "@/components/CourseTile";
import type { Course } from "@/lib/catalog";
import type { ContentCounts } from "@/lib/content";
import type { Dict, Locale } from "@/lib/i18n";

/** One major's courses in one year, a block of notebooks per semester. */
export default function SemesterTiles({ lang, t, semesters, counts, level = 3 }: {
  lang: Locale; t: Dict; semesters: [number | null, Course[]][]; counts: Promise<ContentCounts>; level?: 2 | 3;
}) {
  const H = `h${level}` as "h2" | "h3";
  return (
    <div className={`grid gap-x-8 gap-y-8 ${semesters.length > 1 ? "lg:grid-cols-2" : ""}`}>
      {semesters.map(([sem, list]) => (
        <div key={String(sem)}>
          <H className="mb-3 font-sans text-base font-medium">{sem === null ? <span className="font-normal text-soft">{t.noSemester}</span> : `${t.semester} ${sem}`}</H>
          <ul className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${semesters.length > 1 ? "" : "lg:grid-cols-4"}`}>
            {list.map((c) => (
              <li key={c.code} className="grid">
                <CourseTile code={c.code} name={c.en} lang={lang}
                  badge={<Suspense fallback={null}><CountBadge counts={counts} code={c.code} lang={lang} /></Suspense>} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
