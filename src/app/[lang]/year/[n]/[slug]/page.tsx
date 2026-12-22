import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHead from "@/components/PageHead";
import SemesterTiles from "@/components/SemesterTiles";
import { coursesBySemester, getTrack, levels, tracksForYear, years } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { countOf, getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) =>
    years.flatMap((n) => tracksForYear(n).map((m) => ({ lang, n: String(n), slug: m.slug }))));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/year/[n]/[slug]">): Promise<Metadata> {
  const { lang, n, slug } = await params;
  return isLocale(lang) ? { title: `${getTrack(slug)?.en ?? ""}, ${getDict(lang).year} ${n}` } : {};
}

export default async function YearMajorPage({ params }: PageProps<"/[lang]/year/[n]/[slug]">) {
  const { lang, n, slug } = await params;
  const year = Number(n);
  const majors = tracksForYear(year);
  const major = majors.find((m) => m.slug === slug);
  if (!isLocale(lang) || !major) notFound();
  const t = getDict(lang);
  const semesters = coursesBySemester(year, slug);
  const count = semesters.reduce((a, [, l]) => a + l.length, 0);
  return (
    <>
      <PageHead back={{ href: `/${lang}/year/${year}`, label: `${t.year} ${year}` }} title={<bdi lang="en">{major.en}</bdi>}>
        <p>{lang === "ar" ? major.descAr : major.descEn}</p>
        <p className="mt-1"><bdi lang="en">{levels[year]}</bdi>{lang === "ar" ? "، " : ", "}{countOf(lang, "course", count)}</p>
      </PageHead>
      <div className="page mt-10"><SemesterTiles lang={lang} t={t} semesters={semesters} counts={getContentCounts()} level={2} /></div>
      {majors.length > 1 && (
        <nav aria-labelledby="others" className="page mt-20">
          <h2 id="others" className="mb-3 text-lg">{t.otherMajors} {year}</h2>
          <ul className="flex flex-wrap gap-2">
            {majors.map((m) => (
              <li key={m.slug}>
                <Link href={`/${lang}/year/${year}/${m.slug}`} lang="en" aria-current={m.slug === slug ? "page" : undefined}
                  className={`btn btn-small min-h-11 ${m.slug === slug ? "bg-ink text-white" : "btn-line"}`}>{m.en}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
