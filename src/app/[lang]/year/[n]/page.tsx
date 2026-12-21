import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHead from "@/components/PageHead";
import SemesterTiles from "@/components/SemesterTiles";
import { coursesBySemester, levels, tracksForYear, years } from "@/lib/catalog";
import { getContentCounts } from "@/lib/content";
import { getDict, isLocale, locales } from "@/lib/i18n";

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
        <nav aria-label={t.chooseMajor} className="page mt-6">
          <ul className="flex flex-wrap gap-2">
            {majors.map((m) => <li key={m.slug}><a href={`#${m.slug}`} lang="en" className="btn btn-line">{m.en}</a></li>)}
          </ul>
        </nav>
      )}
      <div className="page mt-10 space-y-14">
        {majors.map((m) => (
          <section key={m.slug} id={m.slug} aria-labelledby={`${m.slug}-title`} className="scroll-mt-6 border-t-[1.5px] border-line pt-8">
            <div className="mb-6">
              <h2 id={`${m.slug}-title`} className="text-xl">
                <Link href={`/${lang}/year/${year}/${m.slug}`} className="hover:text-blue"><bdi lang="en">{m.en}</bdi></Link>
              </h2>
              <p className="mt-1 text-soft">{lang === "ar" ? m.descAr : m.descEn}</p>
            </div>
            <SemesterTiles lang={lang} t={t} semesters={coursesBySemester(year, m.slug)} counts={counts} />
          </section>
        ))}
      </div>
    </>
  );
}
