import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CourseContent, { CourseContentSkeleton } from "@/components/CourseContent";
import CourseTile, { tidyName } from "@/components/CourseTile";
import { courseHome, courses, getCourse, getTrack, levels, tracksForYear, unlockedBy } from "@/lib/catalog";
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
      {/* The notebook's cover, with its name label. */}
      <div data-fam={familyOf(course.code)} className="bg-cover-fam">
        <div className="page py-8 sm:py-14">
          <Link href={courseHome(course, lang)} className="inline-block py-1 font-semibold text-on-fam underline decoration-current/50 underline-offset-4 hover:decoration-current">
            {t.year} {first.year}{tracksForYear(first.year).length > 1 && <>{lang === "ar" ? "، " : ", "}<bdi lang="en">{getTrack(first.track)!.en}</bdi></>}
          </Link>
          <div className="mt-4 max-w-3xl rounded-md bg-white p-5 text-ink sm:p-8">
            <h1 className="border-b-[1.5px] border-ink/30 pb-4 text-2xl sm:text-3xl"><bdi lang="en">{tidyName(course.en)}</bdi></h1>
            <dl className="divide-y-[1.5px] divide-ink/15">
              <LabelRow name={t.code}><bdi lang="en" className="tabular-nums">{course.code}</bdi></LabelRow>
              {byYear.map((y) => (
                <LabelRow key={y} name={`${t.year} ${y}`}>
                  {tracksForYear(y).length > 1
                    ? course.offerings.filter((o) => o.year === y).map((o, i) => (
                      <span key={o.track}>{i > 0 && (lang === "ar" ? "، " : ", ")}<Link href={`/${lang}/year/${y}/${o.track}`} className="link"><bdi lang="en">{getTrack(o.track)!.en}</bdi></Link></span>
                    ))
                    : <Link href={`/${lang}/year/${y}`} className="link"><bdi lang="en">{getTrack(course.offerings.find((o) => o.year === y)!.track)!.en}</bdi></Link>}
                </LabelRow>
              ))}
              <LabelRow name={t.level}><bdi lang="en">{byYear.map((y) => levels[y]).filter((l, i, a) => a.indexOf(l) === i).join(", ")}</bdi></LabelRow>
            </dl>
          </div>
        </div>
      </div>

      <div className="page mt-10 grid gap-x-14 gap-y-14 lg:grid-cols-[1fr_22rem]">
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

function LabelRow({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-2.5">
      <dt className="w-20 shrink-0 text-soft sm:w-28">{name}</dt>
      <dd className="min-w-0 font-semibold">{children}</dd>
    </div>
  );
}

function TileList({ codes, lang }: { codes: string[]; lang: string }) {
  return (
    <ul className="grid grid-cols-2 gap-1.5">
      {codes.map((c) => {
        const course = getCourse(c);
        return (
          <li key={c} className="grid">
            {course ? <CourseTile code={c} name={course.en} lang={lang} />
              : <span className="notebook flex min-h-[5.75rem] items-end border-[1.5px] border-line px-3 py-2.5 text-soft"><bdi lang="en">{c}</bdi></span>}
          </li>
        );
      })}
    </ul>
  );
}
