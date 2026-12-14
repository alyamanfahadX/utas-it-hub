import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CourseSearch from "@/components/CourseSearch";
import HomeActivity, { HomeActivitySkeleton } from "@/components/HomeActivity";
import { Container } from "@/components/PageHeader";
import YearTabs, { type YearTab } from "@/components/YearTabs";
import { courses, coursesBySemester, levels, majors, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);

  const tabs: YearTab[] = years.map((n) => {
    const ms = tracksForYear(n);
    return {
      n,
      level: levels[n],
      count: courses.filter((c) => c.offerings.some((o) => o.year === n)).length,
      majors: ms.map((m) => ({
        slug: m.slug, en: m.en, icon: m.icon, desc: lang === "ar" ? m.descAr : m.descEn,
        count: coursesBySemester(n, m.slug).reduce((a, [, l]) => a + l.length, 0),
      })),
      courses: ms.length === 1 ? coursesBySemester(n, ms[0].slug).flatMap(([, l]) => l).map(({ code, en }) => ({ code, en })) : [],
    };
  });
  const firstYear = tabs[0]?.courses.slice(0, 4) ?? [];

  return (
    <Container className="pb-8">
      <section className="pb-12 pt-10 sm:pt-16">
        <h1 className="max-w-3xl text-[34px] font-semibold leading-[1.25] tracking-tight text-slate-900 sm:text-[44px]">
          {t.homeTitle}
          <span className="block font-normal text-slate-400">
            {t.homeSub.replace("{courses}", String(courses.length)).replace("{majors}", String(majors.length))}
          </span>
        </h1>
        <div className="mt-8 max-w-2xl">
          <CourseSearch items={courses.map(({ code, en, ar }) => ({ code, en, ar }))} lang={lang} placeholder={t.searchPlaceholder} noResults={t.noResults} />
        </div>
        <div className="mt-3 hidden flex-wrap items-center gap-2 sm:flex">
          <span className="text-xs text-slate-400">{t.firstYearCourses}:</span>
          {firstYear.map((c) => (
            <Link key={c.code} href={`/${lang}/course/${c.code}`}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[13px] text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900">
              <span dir="ltr" className="font-mono text-[11px] text-slate-400">{c.code}</span><bdi>{c.en}</bdi>
            </Link>
          ))}
        </div>
      </section>

      <section className="pb-12" aria-labelledby="browse">
        <h2 id="browse" className="mb-4 text-lg font-semibold text-slate-900">{t.browseByYear}</h2>
        <YearTabs lang={lang} t={t} years={tabs} />
      </section>

      <Suspense fallback={<HomeActivitySkeleton />}>
        <HomeActivity lang={lang} t={t} />
      </Suspense>
    </Container>
  );
}
