import Link from "next/link";
import { notFound } from "next/navigation";
import { coursesByYear, getTrack, tracks } from "@/lib/catalog";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => tracks.map((t) => ({ lang, slug: t.slug })));
}

export default async function TrackPage({ params }: PageProps<"/[lang]/track/[slug]">) {
  const { lang, slug } = await params;
  const track = getTrack(slug);
  if (!isLocale(lang) || !track) notFound();
  const t = getDict(lang);
  return (
    <div className="space-y-8">
      <div>
        <Link href={`/${lang}`} className="text-sm text-indigo-700">← {t.back}</Link>
        <h1 className="mt-2 text-2xl font-bold">{lang === "ar" ? track.ar : track.en}</h1>
      </div>
      {coursesByYear(slug).map(([year, sems]) => (
        <section key={year} className="space-y-4">
          <h2 className="text-xl font-semibold">{t.year} {year}</h2>
          {[...sems.entries()].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)).map(([sem, list]) => (
            <div key={String(sem)}>
              {sem !== null && <h3 className="mb-2 text-sm font-medium text-slate-500">{t.semester} {sem}</h3>}
              <div className="grid gap-3 sm:grid-cols-2">
                {list.map((c) => (
                  <Link key={c.code} href={`/${lang}/course/${c.code}`}
                    className="flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 hover:border-indigo-400">
                    <span>{lang === "ar" ? c.ar : c.en}</span>
                    <span dir="ltr" className="font-mono text-xs text-slate-500">{c.code}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
