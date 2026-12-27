import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { notFound } from "next/navigation";
import CourseSearch from "@/components/CourseSearch";
import { CountsFailed } from "@/components/LoadFailed";
import PageMotion from "@/components/PageMotion";
import PlanMap, { type PlanStage } from "@/components/PlanMap";
import RecentContent, { RecentSkeleton } from "@/components/RecentContent";
import YearBook from "@/components/YearBook";
import { coursesBySemester, levels, prerequisiteCodes, searchItems, tracksForYear, years } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { getDict, isLocale } from "@/lib/i18n";

// Consecutive years with the same majors form one stage, so years 3 and 4 share a single choice.
const stages: PlanStage[] = [];
for (const n of years) {
  const majors = tracksForYear(n).map(({ slug, en }) => ({ slug, en }));
  const courses = Object.fromEntries(majors.map((m) => [m.slug, coursesBySemester(n, m.slug).flatMap(([sem, list]) =>
    list.map((c) => ({ code: c.code, en: c.en, sem, pre: prerequisiteCodes(c) })))]));
  const last = stages.at(-1);
  if (last && last.majors.map((m) => m.slug).join() === majors.map((m) => m.slug).join()) last.years.push({ n, courses });
  else stages.push({ years: [{ n, courses }], majors });
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const counts = getContentCounts(); // not awaited: ribbons drop in after the static page

  return (
    <PageMotion>
      <div className="page grid gap-x-16 gap-y-5 pt-9 sm:pt-12 lg:grid-cols-[7fr_5fr] lg:items-end">
        <h1 className="text-4xl">{t.homeTitle}</h1>
        <div>
          <p className="max-w-xl text-haze sm:text-lg">{t.homeSub}</p>
          <div className="mt-5 max-w-xl text-ink">
            <CourseSearch items={searchItems} lang={lang} label={t.searchLabel} placeholder={t.searchPlaceholder} noResults={t.noResults} yearLabel={t.year} large />
          </div>
        </div>
      </div>

      <nav aria-label={t.tracks} className="page mt-9 sm:mt-11">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-7 md:grid-cols-4">
          {years.map((n, i) => (
            <li key={n}>
              <Link href={`/${lang}/year/${n}`} className="group/book block">
                <ViewTransition name={`year-${n}`} share="book" default="none">
                  <YearBook n={n} order={i} label={t.yearNames[n]} level={levels[n]} />
                </ViewTransition>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Suspense fallback={null}><CountsFailed counts={counts} t={t} /></Suspense>
      <div className="mt-20 sm:mt-28"><PlanMap lang={lang} t={t} stages={stages} counts={counts} /></div>

      <div className="sheet mt-16 xl:mt-0">
        <div className="page grid gap-x-16 lg:grid-cols-[8fr_4fr]">
          <section aria-labelledby="recent" className="pb-20 pt-16 lg:pb-24 lg:pt-20">
            <h2 id="recent" className="mb-6 text-3xl">{t.recent}</h2>
            <Suspense fallback={<RecentSkeleton />}><RecentContent lang={lang} t={t} /></Suspense>
          </section>
          <section aria-labelledby="give" className="ribbon self-start px-7 pb-24 pt-14 [--notch:3.5rem] max-lg:mb-20 sm:px-10 lg:pb-32 lg:pt-20 lg:[--notch:4.5rem]">
            <h2 id="give" className="text-3xl">{t.ctaTitle}</h2>
            <p className="mt-3 text-lg">{t.ctaText}</p>
            <Link href={`/${lang}/contribute`} className="btn btn-solid mt-7 min-h-13 px-7 text-lg">{t.contribute}</Link>
          </section>
        </div>
      </div>
    </PageMotion>
  );
}
