import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CountBadge from "@/components/CountBadge";
import CourseContent, { CourseContentSkeleton } from "@/components/CourseContent";
import CourseTile, { tidyName } from "@/components/CourseTile";
import { courseHome, courses, getCourse, getTrack, levels, tracksForYear, unlockedBy } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { getDict, isLocale, locales } from "@/lib/i18n";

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
  const required = course.prerequisites.filter((p) => !p.includes(" or "));
  const alternatives = course.prerequisites.filter((p) => p.includes(" or ")).map((p) => p.split(" or "));
  const after = unlockedBy(course.code);
  const first = course.offerings[0];
  // One line per year: a shared course can sit in several majors of the same year.
  const byYear = [...new Set(course.offerings.map((o) => o.year))].sort();

  return (
    <>
      {/* The notebook's cover. Its ribbon carries the number of files and quizzes inside. */}
      <div data-fam={familyOf(course.code)} className="on-dark bg-cover text-white">
        <div className="page relative py-9 sm:py-14">
          <Link href={courseHome(course, lang)} className="inline-block py-1 text-sm font-medium underline decoration-white/50 decoration-[1.5px] underline-offset-4 hover:decoration-white">
            {t.year} {first.year}{tracksForYear(first.year).length > 1 && <>{lang === "ar" ? "، " : ", "}<bdi lang="en">{getTrack(first.track)!.en}</bdi></>}
          </Link>
          <h1 className="mt-2 max-w-4xl pe-20 text-3xl sm:text-4xl"><bdi lang="en">{tidyName(course.en)}</bdi></h1>
          <dl className="mt-7 grid grid-cols-[auto_1fr] gap-x-10 gap-y-4 pe-16 sm:flex sm:flex-wrap sm:gap-x-12 sm:pe-20">
            <Fact name={t.code}><bdi lang="en" className="tabular-nums">{course.code}</bdi></Fact>
            {byYear.map((y) => (
              <Fact key={y} name={`${t.year} ${y}`}>
                {tracksForYear(y).length > 1
                  ? course.offerings.filter((o) => o.year === y).map((o, i) => (
                    <span key={o.track}>{i > 0 && (lang === "ar" ? "، " : ", ")}<Link href={`/${lang}/year/${y}/${o.track}`} className="underline decoration-white/50 decoration-[1.5px] underline-offset-4 hover:decoration-white"><bdi lang="en">{getTrack(o.track)!.en}</bdi></Link></span>
                  ))
                  : <bdi lang="en">{getTrack(course.offerings.find((o) => o.year === y)!.track)!.en}</bdi>}
              </Fact>
            ))}
            <Fact name={t.level}><bdi lang="en">{byYear.map((y) => levels[y]).filter((l, i, a) => a.indexOf(l) === i).join(", ")}</bdi></Fact>
          </dl>
          <Suspense fallback={null}><CountBadge counts={getContentCounts()} code={course.code} lang={lang} large /></Suspense>
        </div>
      </div>

      <div className="page mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-[1fr_21rem]">
        <Suspense fallback={<CourseContentSkeleton />}><CourseContent code={course.code} lang={lang} t={t} /></Suspense>
        <aside className="space-y-9">
          <section aria-labelledby="before">
            <h2 id="before" className="mb-3 text-lg">{t.needs}</h2>
            {course.prerequisites.length === 0 && <p className="text-soft">{t.needsNone}</p>}
            {required.length > 0 && <TileList codes={required} lang={lang} />}
            {alternatives.map((codes) => (
              <div key={codes.join()} className="mt-3 first-of-type:mt-0">
                <p className="mb-2 text-sm text-soft">{t.either}</p>
                <TileList codes={codes} lang={lang} />
              </div>
            ))}
          </section>
          {after.length > 0 && (
            <section aria-labelledby="after">
              <h2 id="after" className="mb-3 text-lg">{t.opens}</h2>
              <TileList codes={after.map((c) => c.code)} lang={lang} />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-white/85">{name}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function TileList({ codes, lang }: { codes: string[]; lang: string }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {codes.map((c) => {
        const course = getCourse(c);
        return (
          <li key={c} className="grid">
            {course ? <CourseTile code={c} name={course.en} lang={lang} />
              : <span className="notebook flex min-h-[6rem] items-end bg-wash px-3 py-2.5 text-xs text-soft"><bdi lang="en">{c}</bdi></span>}
          </li>
        );
      })}
    </ul>
  );
}
