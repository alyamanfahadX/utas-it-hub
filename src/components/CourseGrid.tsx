import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import type { Course } from "@/lib/catalog";
import type { Dict } from "@/lib/i18n";

/** Courses of one year/major, grouped by semester. Course names stay in English. */
export default function CourseGrid({ lang, t, semesters }: { lang: string; t: Dict; semesters: [number | null, Course[]][] }) {
  return (
    <div className="space-y-8">
      {semesters.map(([sem, list]) => (
        <div key={String(sem)}>
          {sem !== null && <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">{t.semester} {sem}</h3>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <Link key={c.code} href={`/${lang}/course/${c.code}`} className="card card-hover group flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <span className="inline-block rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-medium text-brand-700">{c.code}</span>
                  <div className="mt-2 font-semibold text-slate-800">{c.en}</div>
                </div>
                <ArrowIcon className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-brand-600" />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
