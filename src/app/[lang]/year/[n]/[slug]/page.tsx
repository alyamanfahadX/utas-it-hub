import { notFound } from "next/navigation";
import CourseGrid from "@/components/CourseGrid";
import PageHeader from "@/components/PageHeader";
import TrackIcon from "@/components/TrackIcon";
import { coursesBySemester, levels, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) =>
    years.flatMap((n) => tracksForYear(n).map((m) => ({ lang, n: String(n), slug: m.slug }))));
}

export default async function YearMajorPage({ params }: PageProps<"/[lang]/year/[n]/[slug]">) {
  const { lang, n, slug } = await params;
  const year = Number(n);
  const major = isLocale(lang) ? tracksForYear(year).find((m) => m.slug === slug) : undefined;
  if (!isLocale(lang) || !major) notFound();
  const t = getDict(lang);
  const semesters = coursesBySemester(year, slug);
  const count = semesters.reduce((a, [, l]) => a + l.length, 0);
  return (
    <>
      <PageHeader back={`/${lang}/year/${year}`} backLabel={`${t.year} ${year}`}>
        <div className="flex items-center gap-4">
          <TrackIcon name={major.icon} color={major.color} size="lg" />
          <div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">{major.en}</h1>
            <p className="mt-1 text-brand-100">{t.year} {year} · <span dir="ltr">{levels[year]}</span> · {count} {t.coursesIn}</p>
          </div>
        </div>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <CourseGrid lang={lang} t={t} semesters={semesters} />
      </div>
    </>
  );
}
