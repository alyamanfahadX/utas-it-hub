import Link from "next/link";
import { Suspense } from "react";
import CourseFiles from "@/components/CourseFiles";
import { notFound } from "next/navigation";
import { courses, getCourse, getTrack } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => courses.map((c) => ({ lang, code: c.code })));
}

export default async function CoursePage({ params }: PageProps<"/[lang]/course/[code]">) {
  const { lang, code } = await params;
  const course = getCourse(code);
  if (!isLocale(lang) || !course) notFound();
  const t = getDict(lang);
  const name = (c: string) => {
    const p = getCourse(c);
    return p ? (lang === "ar" ? p.ar : p.en) : c;
  };
  return (
    <div className="space-y-8">
      <div>
        <Link href={`/${lang}`} className="text-sm text-indigo-700">← {t.back}</Link>
        <h1 className="mt-2 text-2xl font-bold">{lang === "ar" ? course.ar : course.en}</h1>
        <p dir="ltr" className={`font-mono text-slate-500 ${lang === "ar" ? "text-right" : ""}`}>{course.code}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[...new Set(course.offerings.map((o) => o.track))].map((s) => {
            const tr = getTrack(s)!;
            return (
              <Link key={s} href={`/${lang}/track/${s}`} className="rounded-full bg-indigo-50 px-3 py-1 text-xs text-indigo-700">
                {lang === "ar" ? tr.ar : tr.en}
              </Link>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-slate-600">
          {t.prerequisites}:{" "}
          {course.prerequisites.length === 0
            ? t.none
            : course.prerequisites.map((p, i) => {
                const codes = p.split(" or ");
                return (
                  <span key={p}>
                    {i > 0 && "، "}
                    {codes.map((c, j) => (
                      <span key={c}>
                        {j > 0 && (lang === "ar" ? " أو " : " or ")}
                        {getCourse(c) ? <Link className="text-indigo-700 underline" href={`/${lang}/course/${c}`}>{name(c)}</Link> : c}
                      </span>
                    ))}
                  </span>
                );
              })}
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-500">{t.loading}</p>}>
        <CourseFiles code={course.code} lang={lang} t={t} />
      </Suspense>
      <Link href={`/${lang}/contribute?course=${course.code}`} className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">{t.contribute}</Link>
    </div>
  );
}
