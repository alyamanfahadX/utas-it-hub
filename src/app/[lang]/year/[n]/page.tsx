import Link from "next/link";
import { notFound } from "next/navigation";
import CourseGrid from "@/components/CourseGrid";
import PageHeader, { Container } from "@/components/PageHeader";
import TrackIcon from "@/components/TrackIcon";
import { ArrowIcon } from "@/components/icons";
import { coursesBySemester, levels, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => years.map((n) => ({ lang, n: String(n) })));
}

export default async function YearPage({ params }: PageProps<"/[lang]/year/[n]">) {
  const { lang, n } = await params;
  const year = Number(n);
  if (!isLocale(lang) || !years.includes(year)) notFound();
  const t = getDict(lang);
  const majors = tracksForYear(year);
  const single = majors.length === 1;
  return (
    <>
      <PageHeader crumbs={[{ label: t.navHome, href: `/${lang}` }, { label: `${t.year} ${year}` }]}>
        <p className="text-sm text-slate-500"><span dir="ltr">{levels[year]}</span></p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{t.year} {year}</h1>
        {single && <p className="mt-2 text-slate-500"><bdi>{majors[0].en}</bdi></p>}
      </PageHeader>
      <Container className="py-8">
        {single ? (
          <CourseGrid lang={lang} t={t} semesters={coursesBySemester(year, majors[0].slug)} />
        ) : (
          <>
            <h2 className="mb-4 text-lg font-semibold text-slate-900">{t.chooseMajor}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {majors.map((m) => {
                const count = coursesBySemester(year, m.slug).reduce((a, [, l]) => a + l.length, 0);
                return (
                  <Link key={m.slug} href={`/${lang}/year/${year}/${m.slug}`} className="card card-hover group flex flex-col p-5">
                    <div className="flex items-center justify-between">
                      <TrackIcon name={m.icon} />
                      <span className="text-xs text-slate-400"><span className="font-mono">{count}</span> {t.courses}</span>
                    </div>
                    <h3 className="mt-4 font-semibold text-slate-900"><bdi>{m.en}</bdi></h3>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-500">{lang === "ar" ? m.descAr : m.descEn}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-700 group-hover:text-slate-900">
                      {t.browse}<ArrowIcon className="h-4 w-4" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
