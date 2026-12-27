import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CountBadge, { CourseSwatch, Swatch } from "@/components/CountBadge";
import CourseSpine from "@/components/CourseSpine";
import DeskEnd from "@/components/DeskEnd";
import { CountsFailed } from "@/components/LoadFailed";
import PageMotion from "@/components/PageMotion";
import SemesterTiles from "@/components/SemesterTiles";
import YearHead from "@/components/YearHead";
import { coursesBySemester, levels, tracksForYear, years } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { countOf, getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => years.map((n) => ({ lang, n: String(n) })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/year/[n]">): Promise<Metadata> {
  const { lang, n } = await params;
  return isLocale(lang) ? { title: `${getDict(lang).year} ${n}` } : {};
}

export default async function YearPage({ params }: PageProps<"/[lang]/year/[n]">) {
  const { lang, n } = await params;
  const year = Number(n);
  if (!isLocale(lang) || !years.includes(year)) notFound();
  const t = getDict(lang);
  const majors = tracksForYear(year);
  const counts = getContentCounts();
  return (
    <PageMotion>
      <YearHead n={year} title={t.yearNames[year]}>
        <p lang="en" className="text-lg text-haze"><bdi>{levels[year]}</bdi></p>
        {majors.length === 1 && <p className="mt-1 text-mist">{lang === "ar" ? majors[0].descAr : majors[0].descEn}</p>}
      </YearHead>
      <Suspense fallback={null}><CountsFailed counts={counts} t={t} /></Suspense>
      {majors.length === 1 ? (
        <div className="page pt-12"><SemesterTiles lang={lang} t={t} semesters={coursesBySemester(year, majors[0].slug)} counts={counts} /></div>
      ) : (
        // One pile of notebooks per major. Small screens only show what each pile holds, and open it on its own page.
        <ul className={`page grid gap-x-8 gap-y-10 pt-12 sm:gap-y-2 sm:grid-cols-2 ${majors.length === 3 ? "lg:grid-cols-3 lg:gap-x-12" : "xl:grid-cols-4"}`} aria-label={t.chooseMajor}>
          {majors.map((m) => {
            const semesters = coursesBySemester(year, m.slug);
            const list = semesters.flatMap(([, l]) => l);
            return (
              <li key={m.slug} className="relative border-t-2 border-white pt-4 sm:row-span-3 sm:pb-10 sm:grid sm:grid-rows-subgrid sm:gap-y-2">
                <h2 className="text-xl leading-tight xl:text-lg xl:leading-tight"><Link href={`/${lang}/year/${year}/${m.slug}`} className="underline-offset-6 after:absolute after:inset-0 hover:underline sm:after:hidden"><bdi lang="en">{m.en}</bdi></Link></h2>
                <p className="mt-2 text-sm text-mist sm:mt-0">{lang === "ar" ? m.descAr : m.descEn}</p>
                <div aria-hidden className="mt-3 flex gap-1 sm:hidden">{list.map((c) => <Suspense key={c.code} fallback={<Swatch code={c.code} />}><CourseSwatch counts={counts} code={c.code} /></Suspense>)}</div>
                <p className="mt-2 text-sm text-mist sm:hidden">{countOf(lang, "course", list.length)}</p>
                <div className="mt-3 grid content-start gap-5 max-sm:hidden">
                  {semesters.map(([sem, courses]) => (
                    <div key={String(sem)}>
                      <h3 className="mb-2 text-sm font-normal text-mist">{sem === null ? t.noSemester : `${t.semester} ${sem}`}</h3>
                      <ul className="grid gap-[3px]">
                        {courses.map((c) => (
                          <li key={c.code} className="grid">
                            <CourseSpine code={c.code} name={c.en} lang={lang} badge={<Suspense fallback={null}>
                              <CountBadge counts={counts} code={c.code} lang={lang} className="end-2.5 top-0 h-8 w-5.5 text-xs [--notch:6px] [--pad:0.4rem]" />
                            </Suspense>} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <DeskEnd />
    </PageMotion>
  );
}
