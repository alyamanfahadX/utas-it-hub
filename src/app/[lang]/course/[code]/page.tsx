import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { notFound } from "next/navigation";
import BlockNumber from "@/components/BlockNumber";
import CountBadge from "@/components/CountBadge";
import CourseContent, { CourseContentSkeleton } from "@/components/CourseContent";
import CourseLinks from "@/components/CourseLinks";
import PageMotion from "@/components/PageMotion";
import TrackUsage from "@/components/TrackUsage";
import { courseHome, courses, getCourse, getTrack, levels, tracksForYear } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { tidyName } from "@/lib/format";
import { getDict, isLocale, locales } from "@/lib/i18n";
import { closeCourse, coverMotion } from "@/lib/motion";

export function generateStaticParams() {
  return locales.flatMap((lang) => courses.map((c) => ({ lang, code: c.code })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/course/[code]">): Promise<Metadata> {
  const course = getCourse((await params).code);
  return course ? { title: `${course.en} (${course.code})` } : {};
}

export default async function CoursePage({ params }: PageProps<"/[lang]/course/[code]">) {
  const { lang, code } = await params;
  const course = getCourse(code);
  if (!isLocale(lang) || !course) notFound();
  const t = getDict(lang);
  const counts = getContentCounts();
  const first = course.offerings[0];
  // One line per year: a shared course can sit in several majors of the same year.
  const byYear = [...new Set(course.offerings.map((o) => o.year))].sort();

  return (
    <PageMotion>
      <TrackUsage event="course_open" item={course.code} />
      <div className="page relative z-1 py-6 sm:py-8">
        <Link href={courseHome(course, lang)} transitionTypes={closeCourse(course.code)} className="link-desk mb-4 inline-block py-1 text-sm">
          {t.year} {first.year}{tracksForYear(first.year).length > 1 && <>{t.listJoin}<bdi lang="en">{getTrack(first.track)!.en}</bdi></>}
        </Link>
        {/* The notebook's cover, with the number from its code printed on it. The ribbon counts what is inside. */}
        <div className="relative">
          <ViewTransition name={`course-${course.code}`} share={coverMotion(course.code)} default="none">
            <div data-fam={familyOf(course.code)} className="big-book">
              <div className="relative overflow-clip px-6 pb-7 pt-7 sm:px-12 sm:pb-10 sm:pt-12">
                <BlockNumber value={course.code.match(/\d+/)![0]} className="absolute bottom-0 end-6 h-20 text-print sm:end-12 sm:h-28 lg:h-34" />
                <h1 className="relative max-w-[20ch] text-4xl"><bdi lang="en">{tidyName(course.en)}</bdi></h1>
                <dl className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-4 max-sm:pb-24 sm:mt-14 sm:flex sm:max-w-[62%] sm:flex-wrap sm:gap-x-12">
                  <Fact name={t.code}><bdi lang="en" className="tabular-nums">{course.code}</bdi></Fact>
                  <Fact name={t.level}><bdi lang="en">{byYear.map((y) => levels[y]).filter((l, i, a) => a.indexOf(l) === i).join(", ")}</bdi></Fact>
                  {byYear.map((y) => (
                    <Fact key={y} name={`${t.year} ${y}`}>
                      {tracksForYear(y).length > 1
                        ? course.offerings.filter((o) => o.year === y).map((o, i) => (
                          <span key={o.track}>{i > 0 && t.listJoin}<Link href={`/${lang}/year/${y}/${o.track}`} transitionTypes={closeCourse(course.code)} className="link-desk"><bdi lang="en">{getTrack(o.track)!.en}</bdi></Link></span>
                        ))
                        : <bdi lang="en">{getTrack(course.offerings.find((o) => o.year === y)!.track)!.en}</bdi>}
                    </Fact>
                  ))}
                </dl>
              </div>
            </div>
          </ViewTransition>
          <Suspense fallback={null}>
            <CountBadge counts={counts} code={course.code} lang={lang}
              className="end-7 top-[calc(100%-var(--spine)*0.72)] z-10 [view-transition-name:course-ribbon] h-24 w-13 text-xl [--notch:14px] [--pad:1.75rem] sm:end-16 sm:h-36 sm:w-19 sm:text-2xl sm:[--notch:20px] sm:[--pad:2.75rem]" />
          </Suspense>
        </div>
      </div>

      <div className="sheet mt-2 sm:mt-4">
        <div className="page pb-20 pt-16 sm:pt-24 lg:pb-28">
          <Suspense fallback={<CourseContentSkeleton />}><CourseContent code={course.code} lang={lang} t={t} /></Suspense>
        </div>
      </div>

      <CourseLinks course={course} lang={lang} t={t} counts={counts} />
    </PageMotion>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 max-w-md">
      <dt className="text-sm">{name}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
