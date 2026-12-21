import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { NoteIcon, QuestionIcon } from "@/components/icons";
import PlanBoard, { type PlanStage } from "@/components/PlanBoard";
import RecentContent, { RecentSkeleton } from "@/components/RecentContent";
import { coursesBySemester, levels, prerequisiteCodes, tracksForYear, years } from "@/lib/catalog";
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
      <div className="page pt-9 sm:pt-14">
        <h1 className="max-w-4xl text-3xl sm:text-4xl">{t.homeTitle}</h1>
        <p className="mt-4 max-w-2xl text-lg text-soft">{t.homeSub}</p>
        <div className="mt-9">
          <PlanBoard lang={lang} t={t} stages={stages} counts={counts} legend={
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-soft">
              <span className="font-semibold text-ink">{t.coverKey}:</span>
              {families.map((f) => (
                <span key={f.key} data-fam={f.key} className="inline-flex items-center gap-2">
                  <span className="notebook h-5 w-4 bg-cover-fam" aria-hidden /><bdi lang="en">{f.label}</bdi>
                </span>
              ))}
              <span className="flex basis-full gap-5">
                <span className="inline-flex items-center gap-1.5"><NoteIcon className="h-4 w-4" />{t.keyFiles}</span>
                <span className="inline-flex items-center gap-1.5"><QuestionIcon className="h-4 w-4" />{t.keyQuizzes}</span>
              </span>
            </div>
          } />
        </div>
      </div>

      <div className="page mt-20 grid gap-x-14 gap-y-12 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="recent">
          <h2 id="recent" className="mb-5 text-2xl">{t.recent}</h2>
          <Suspense fallback={<RecentSkeleton />}><RecentContent lang={lang} t={t} /></Suspense>
        </section>
        <section aria-labelledby="give" className="notebook self-start bg-[#f1b721] p-7">
          <h2 id="give" className="text-xl">{t.ctaTitle}</h2>
          <p className="mt-2">{t.ctaText}</p>
          <Link href={`/${lang}/contribute`} className="btn btn-solid mt-6">{t.contribute}</Link>
        </section>
      </div>
    </>
  );
}
