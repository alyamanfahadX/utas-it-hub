import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHead from "@/components/PageHead";
import SemesterTiles from "@/components/SemesterTiles";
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
    <>
      <PageHead title={`${t.year} ${year}`}><p lang="en"><bdi>{levels[year]}</bdi></p></PageHead>
      {majors.length > 1 && (
        <nav aria-label={t.chooseMajor} className="page mt-8">
          <ul className="flex flex-wrap gap-2">
            {majors.map((m) => <li key={m.slug}><a href={`#${m.slug}`} lang="en" className="btn btn-line btn-small min-h-11">{m.en}</a></li>)}
          </ul>
        </nav>
      )}
      <div className="page mt-12 space-y-16">
        {majors.map((m) => {
          const semesters = coursesBySemester(year, m.slug);
          return (
            <section key={m.slug} id={m.slug} aria-labelledby={`${m.slug}-title`} className="grid scroll-mt-24 gap-x-12 gap-y-6 border-t-2 border-ink pt-5 xl:grid-cols-[17rem_1fr]">
              <div className="xl:sticky xl:top-28 xl:self-start">
                <h2 id={`${m.slug}-title`} className="text-xl">
                  <Link href={`/${lang}/year/${year}/${m.slug}`} className="hover:text-blue"><bdi lang="en">{m.en}</bdi></Link>
                </h2>
                <p className="mt-1 text-soft">{lang === "ar" ? m.descAr : m.descEn}</p>
                <p className="mt-1 text-sm text-soft">{countOf(lang, "course", semesters.reduce((a, [, l]) => a + l.length, 0))}</p>
              </div>
              <SemesterTiles lang={lang} t={t} semesters={semesters} counts={counts} />
            </section>
          );
        })}
      </div>
    </>
  );
}
