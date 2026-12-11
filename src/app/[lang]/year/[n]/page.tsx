import Link from "next/link";
import { notFound } from "next/navigation";
import CourseGrid from "@/components/CourseGrid";
import PageHeader from "@/components/PageHeader";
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
      <PageHeader back={`/${lang}`} backLabel={t.back}>
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold text-white">{year}</span>
          <div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">{t.year} {year}</h1>
            <p className="mt-1 text-brand-100" dir="ltr">{levels[year]}{single ? ` · ${majors[0].en}` : ""}</p>
          </div>
        </div>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {single ? (
          <CourseGrid lang={lang} t={t} semesters={coursesBySemester(year, majors[0].slug)} />
        ) : (
          <>
            <h2 className="mb-6 text-2xl font-bold text-slate-900">{t.chooseMajor}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {majors.map((m) => {
                const count = coursesBySemester(year, m.slug).reduce((a, [, l]) => a + l.length, 0);
                return (
                  <Link key={m.slug} href={`/${lang}/year/${year}/${m.slug}`} className="card card-hover group flex flex-col p-6">
                    <div className="flex items-start justify-between">
                      <TrackIcon name={m.icon} color={m.color} />
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{count} {t.courses}</span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold text-slate-900" dir="ltr">{m.en}</h3>
                    <p className="mt-1 flex-1 text-sm text-slate-500">{lang === "ar" ? m.descAr : m.descEn}</p>
                    <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
                      {t.browse}<ArrowIcon className="h-4 w-4 transition group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}
