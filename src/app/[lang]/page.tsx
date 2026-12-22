import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CourseSearch from "@/components/CourseSearch";
import PlanBoard, { type PlanStage } from "@/components/PlanBoard";
import RecentContent, { RecentSkeleton } from "@/components/RecentContent";
import { coursesBySemester, levels, prerequisiteCodes, searchItems, tracksForYear, years } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { families } from "@/lib/family";
import { getDict, isLocale } from "@/lib/i18n";

// Consecutive years with the same majors form one stage, so years 3 and 4 share a single choice.
const stages: PlanStage[] = [];
for (const n of years) {
  const majors = tracksForYear(n).map(({ slug, en }) => ({ slug, en }));
  const courses = Object.fromEntries(majors.map((m) => [m.slug, coursesBySemester(n, m.slug).flatMap(([sem, list]) =>
    list.map((c) => ({ code: c.code, en: c.en, sem, pre: prerequisiteCodes(c) })))]));
  const last = stages.at(-1);
  const year = { n, level: levels[n], courses };
  if (last && last.majors.map((m) => m.slug).join() === majors.map((m) => m.slug).join()) last.years.push(year);
  else stages.push({ years: [year], majors });
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const counts = getContentCounts(); // not awaited: badges stream in after the static page

  return (
    <>
      {/* The site's own notebook, taken from the logo, with its ribbon hanging onto the plan. */}
      <div className="on-dark relative bg-ink text-white">
        <div className="page relative">
          <div className="relative z-10 max-w-2xl py-14 sm:py-20 lg:py-24">
            <h1 className="text-3xl sm:text-4xl">{t.homeTitle}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/80">{t.homeSub}</p>
            <div data-hero-search className="mt-8 max-w-xl text-ink">
              <CourseSearch items={searchItems} lang={lang} label={t.searchLabel} placeholder={t.searchPlaceholder} noResults={t.noResults} yearLabel={t.year} large />
            </div>
          </div>
          <HeroMark />
        </div>
      </div>

      <div className="page pt-10 sm:pt-14">
        <PlanBoard lang={lang} t={t} stages={stages} counts={counts} legend={
          <div className="mt-10 grid gap-x-12 gap-y-4 rounded-xl bg-wash px-5 py-5 text-sm sm:px-7 lg:grid-cols-[auto_1fr]">
            <p className="flex items-center gap-3">
              <span className="notebook relative h-9 w-7 shrink-0 bg-ink" aria-hidden><span className="ribbon absolute -bottom-1 end-1.5 h-4 w-2.5 [--notch:3px]" /></span>
              {t.keyRibbon}
            </p>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end" aria-label={t.coverKey}>
              {families.map((f) => (
                <li key={f.key} data-fam={f.key} className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-xs bg-cover" aria-hidden /><bdi lang="en">{f.label}</bdi>
                </li>
              ))}
            </ul>
          </div>
        } />
      </div>

      <section aria-labelledby="recent" className="page mt-20">
        <h2 id="recent" className="mb-5 text-2xl">{t.recent}</h2>
        <Suspense fallback={<RecentSkeleton />}><RecentContent lang={lang} t={t} /></Suspense>
      </section>

      <section aria-labelledby="give" className="-mb-20 mt-20 bg-ribbon">
        <div className="page flex flex-wrap items-center justify-between gap-x-10 gap-y-6 py-12">
          <div>
            <h2 id="give" className="text-2xl">{t.ctaTitle}</h2>
            <p className="mt-1 text-lg">{t.ctaText}</p>
          </div>
          <Link href={`/${lang}/contribute`} className="btn btn-solid min-h-13 px-7 text-lg">{t.contribute}</Link>
        </div>
      </section>
    </>
  );
}

/** The logo at cover size: its notebook sits on the foot of the band and its ribbon hangs below. */
function HeroMark() {
  return (
    <div aria-hidden className="absolute bottom-0 end-8 hidden aspect-[28/30] h-[64%] lg:block xl:h-[84%]">
      <svg viewBox="2 0 28 30" className="h-full w-full text-ink-2">
        <path fill="currentColor" fillRule="evenodd" d="M2 6Q2 0 8 0H27Q30 0 30 3V22H8A2 2 0 0 0 8 26H14V30H8Q2 30 2 24Z M26 26H30V28Q30 30 28 30H26ZM7 5H11V17H7Z M13 5H25V9H21V17H17V9H13Z" />
      </svg>
      <span className="ribbon absolute -bottom-12 left-1/2 top-[80%] w-[28.57%] [--notch:22px]" />
    </div>
  );
}
