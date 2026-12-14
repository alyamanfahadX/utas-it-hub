import { notFound } from "next/navigation";
import CourseGrid from "@/components/CourseGrid";
import PageHeader, { Container } from "@/components/PageHeader";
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
      <PageHeader crumbs={[{ label: t.navHome, href: `/${lang}` }, { label: `${t.year} ${year}`, href: `/${lang}/year/${year}` }, { label: major.en }]}>
        <div className="flex items-center gap-4">
          <TrackIcon name={major.icon} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"><bdi>{major.en}</bdi></h1>
            <p className="mt-1 text-sm text-slate-500">{t.year} {year} · <span dir="ltr">{levels[year]}</span> · {count} {t.coursesIn}</p>
          </div>
        </div>
      </PageHeader>
      <Container className="py-8">
        <CourseGrid lang={lang} t={t} semesters={semesters} />
      </Container>
    </>
  );
}
