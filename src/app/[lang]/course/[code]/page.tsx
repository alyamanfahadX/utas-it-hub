import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CourseFiles, { CourseFilesSkeleton } from "@/components/CourseFiles";
import PageHeader from "@/components/PageHeader";
import { UploadIcon } from "@/components/icons";
import { courseHome, courses, getCourse, getTrack, tracksForYear } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => courses.map((c) => ({ lang, code: c.code })));
}

export default async function CoursePage({ params }: PageProps<"/[lang]/course/[code]">) {
  const { lang, code } = await params;
  const course = getCourse(code);
  if (!isLocale(lang) || !course) notFound();
  const t = getDict(lang);
  const first = course.offerings[0];
  return (
    <>
      <PageHeader back={courseHome(course, lang)} backLabel={`${t.year} ${first.year}${tracksForYear(first.year).length > 1 ? ` · ${getTrack(first.track)!.en}` : ""}`}>
        <span dir="ltr" className="inline-block rounded-lg bg-white/15 px-3 py-1 font-mono text-sm font-medium text-white">{course.code}</span>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{course.en}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {course.offerings.map((o) => {
            const multi = tracksForYear(o.year).length > 1;
            return (
              <Link key={`${o.year}-${o.track}`} href={multi ? `/${lang}/year/${o.year}/${o.track}` : `/${lang}/year/${o.year}`}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white hover:bg-white/20">
                {t.year} {o.year} · <span dir="ltr">{getTrack(o.track)!.en}</span>
              </Link>
            );
          })}
        </div>
        {course.prerequisites.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-brand-100">
            <span>{t.prerequisites}:</span>
            {course.prerequisites.flatMap((p) => p.split(" or ")).map((c) => {
              const pre = getCourse(c);
              return pre ? (
                <Link key={c} href={`/${lang}/course/${c}`} className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">
                  <span dir="ltr">{pre.en}</span>
                </Link>
              ) : (
                <span key={c} dir="ltr" className="font-mono text-xs">{c}</span>
              );
            })}
          </div>
        )}
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
        <Suspense fallback={<CourseFilesSkeleton />}>
          <CourseFiles code={course.code} lang={lang} t={t} />
        </Suspense>
        <div className="card flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <div>
            <div className="font-bold text-slate-900">{t.ctaTitle}</div>
            <div className="text-sm text-slate-500">{t.ctaText}</div>
          </div>
          <Link href={`/${lang}/contribute?course=${course.code}`} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">
            <UploadIcon className="h-5 w-5" />{t.contribute}
          </Link>
        </div>
      </div>
    </>
  );
}
