import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import type { Course } from "@/lib/catalog";
import type { Dict } from "@/lib/i18n";

/** Courses of one year/major, grouped by semester, as list panels. Course names stay in English. */
export default function CourseGrid({ lang, t, semesters }: { lang: string; t: Dict; semesters: [number | null, Course[]][] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {semesters.map(([sem, list]) => (
        <section key={String(sem)} className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-medium text-slate-900">{sem !== null ? `${t.semester} ${sem}` : t.courses}</h2>
            <span className="font-mono text-xs text-slate-400">{list.length}</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {list.map((c) => (
              <li key={c.code}>
                <Link href={`/${lang}/course/${c.code}`} className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-slate-50">
                  <span dir="ltr" className="w-20 shrink-0 font-mono text-xs text-slate-500">{c.code}</span>
                  <span dir="ltr" className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 rtl:text-right">{c.en}</span>
                  <ArrowIcon className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-slate-700" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
