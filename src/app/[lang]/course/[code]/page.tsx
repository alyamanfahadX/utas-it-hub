import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CourseFiles, { CourseFilesSkeleton } from "@/components/CourseFiles";
import PageHeader, { Container, type Crumb } from "@/components/PageHeader";
import { UploadIcon } from "@/components/icons";
import { courses, getCourse, getTrack, tracksForYear } from "@/lib/catalog";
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
  const multi = tracksForYear(first.year).length > 1;
  const crumbs: Crumb[] = [{ label: t.navHome, href: `/${lang}` }, { label: `${t.year} ${first.year}`, href: `/${lang}/year/${first.year}` }];
  if (multi) crumbs.push({ label: getTrack(first.track)!.en, href: `/${lang}/year/${first.year}/${first.track}` });
  crumbs.push({ label: course.code });
  return (
    <>
      <PageHeader crumbs={crumbs} actions={
        <Link href={`/${lang}/contribute?course=${course.code}`} className="btn btn-primary"><UploadIcon className="h-4 w-4" />{t.contribute}</Link>
      }>
        <span dir="ltr" className="font-mono text-sm text-slate-500">{course.code}</span>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"><bdi>{course.en}</bdi></h1>
        <dl className="mt-5 flex flex-col gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {course.offerings.map((o) => {
              const m = tracksForYear(o.year).length > 1;
              return (
                <Link key={`${o.year}-${o.track}`} href={m ? `/${lang}/year/${o.year}/${o.track}` : `/${lang}/year/${o.year}`}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900">
                  {t.year} {o.year} · <bdi>{getTrack(o.track)!.en}</bdi>
                </Link>
              );
            })}
          </div>
          {course.prerequisites.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-slate-500">
              <dt className="text-xs">{t.prerequisites}:</dt>
              {course.prerequisites.flatMap((p) => p.split(" or ")).map((c) => {
                const pre = getCourse(c);
                return (
                  <dd key={c}>
                    {pre ? (
                      <Link href={`/${lang}/course/${c}`} className="text-xs text-slate-700 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700"><bdi>{pre.en}</bdi></Link>
                    ) : <span dir="ltr" className="font-mono text-xs">{c}</span>}
                  </dd>
                );
              })}
            </div>
          )}
        </dl>
      </PageHeader>
      <Container className="py-8">
        <Suspense fallback={<CourseFilesSkeleton />}>
          <CourseFiles code={course.code} lang={lang} t={t} />
        </Suspense>
      </Container>
    </>
  );
}
