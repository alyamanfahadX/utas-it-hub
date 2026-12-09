import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import TrackIcon from "@/components/TrackIcon";
import { ArrowIcon } from "@/components/icons";
import { coursesByYear, getTrack, trackCount, tracks } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => tracks.map((t) => ({ lang, slug: t.slug })));
}

export default async function TrackPage({ params }: PageProps<"/[lang]/track/[slug]">) {
  const { lang, slug } = await params;
  const track = getTrack(slug);
  if (!isLocale(lang) || !track) notFound();
  const t = getDict(lang);
  const years = coursesByYear(slug);
  return (
    <>
      <PageHeader back={`/${lang}`} backLabel={t.back}>
        <div className="flex items-center gap-4">
          <TrackIcon name={track.icon} color={track.color} size="lg" />
          <div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">{lang === "ar" ? track.ar : track.en}</h1>
            <p className="mt-1 text-brand-100">{lang === "ar" ? track.descAr : track.descEn} · {trackCount(slug)} {t.coursesIn}</p>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap gap-2">
          {years.map(([y]) => (
            <a key={y} href={`#year-${y}`} className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white backdrop-blur hover:bg-white/20">{t.year} {y}</a>
          ))}
        </div>
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-12 sm:px-6">
        {years.map(([year, sems]) => (
          <section key={year} id={`year-${year}`} className="scroll-mt-24">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">{year}</span>
              <h2 className="text-2xl font-bold text-slate-900">{t.year} {year}</h2>
            </div>
            <div className="space-y-8">
              {[...sems.entries()].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)).map(([sem, list]) => (
                <div key={String(sem)}>
                  {sem !== null && <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">{t.semester} {sem}</h3>}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((c) => (
                      <Link key={c.code} href={`/${lang}/course/${c.code}`} className="card card-hover group flex items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <span dir="ltr" className="inline-block rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-medium text-brand-700">{c.code}</span>
                          <div className="mt-2 font-semibold text-slate-800">{lang === "ar" ? c.ar : c.en}</div>
                        </div>
                        <ArrowIcon className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-brand-600" />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
