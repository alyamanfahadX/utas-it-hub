import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import DeskEnd from "@/components/DeskEnd";
import { CountsFailed } from "@/components/LoadFailed";
import PageMotion from "@/components/PageMotion";
import SemesterTiles from "@/components/SemesterTiles";
import YearHead from "@/components/YearHead";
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
  const counts = getContentCounts();
  return (
    <PageMotion>
      <YearHead n={year} title={<bdi lang="en">{major.en}</bdi>}
        back={<Link href={`/${lang}/year/${year}`} className="link-desk mb-1 inline-block py-1 text-sm">{t.yearNames[year]}</Link>}>
        <p className="text-haze sm:text-lg">{lang === "ar" ? major.descAr : major.descEn}</p>
        <p className="mt-1 text-mist"><bdi lang="en">{levels[year]}</bdi>{t.listJoin}{countOf(lang, "course", count)}</p>
      </YearHead>
      {majors.length > 1 && (
        <nav aria-label={`${t.otherMajors} ${year}`} className="mt-9 overflow-x-auto [scrollbar-width:none]">
          <ul className="page flex w-max min-w-full gap-1.5">
            {majors.map((m) => (
              <li key={m.slug}>
                <Link href={`/${lang}/year/${year}/${m.slug}`} lang="en" aria-current={m.slug === slug ? "page" : undefined}
                  className={`btn whitespace-nowrap ${m.slug === slug ? "bg-white text-ink" : "btn-desk"}`}>{m.en}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Suspense fallback={null}><CountsFailed counts={counts} t={t} /></Suspense>
      <div className="page pt-10"><SemesterTiles lang={lang} t={t} semesters={semesters} counts={counts} /></div>
      <DeskEnd />
    </PageMotion>
  );
}
