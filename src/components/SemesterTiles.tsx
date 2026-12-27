import { Suspense } from "react";
import CountBadge from "@/components/CountBadge";
import CourseTile from "@/components/CourseTile";
import type { Course } from "@/lib/catalog";
import type { ContentCounts } from "@/lib/content";
import type { Dict, Locale } from "@/lib/i18n";

/** One major's courses in one year, laid out on the desk: a block of notebooks per semester. */
export default function SemesterTiles({ lang, t, semesters, counts }: {
  lang: Locale; t: Dict; semesters: [number | null, Course[]][]; counts: Promise<ContentCounts | null>;
}) {
  return (
    <div className={`grid gap-x-14 gap-y-12 ${semesters.length > 1 ? "lg:grid-cols-2" : ""}`}>
      {semesters.map(([sem, list]) => (
        <section key={String(sem)} aria-labelledby={`sem-${sem}`}>
          <h2 id={`sem-${sem}`} className={`mb-4 border-t-2 border-white pt-3 ${sem === null ? "text-base font-normal text-mist" : "text-lg"}`}>{sem === null ? t.noSemester : `${t.semester} ${sem}`}</h2>
          <ul className={`grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-3 ${semesters.length > 1 ? "" : "lg:grid-cols-5"}`}>
            {list.map((c) => (
              <li key={c.code} className="grid">
                <CourseTile code={c.code} name={c.en} lang={lang} size="desk"
                  badge={<Suspense fallback={null}><CountBadge counts={counts} code={c.code} lang={lang} /></Suspense>} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
