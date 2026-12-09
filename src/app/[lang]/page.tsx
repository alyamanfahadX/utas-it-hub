import Link from "next/link";
import CourseSearch from "@/components/CourseSearch";
import { courses, trackCount, tracks } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  return (
    <div className="space-y-10">
      <section className="space-y-4 text-center">
        <h1 className="text-3xl font-bold">{t.siteName}</h1>
        <p className="text-slate-600">{t.tagline}</p>
        <div className="mx-auto max-w-xl text-start">
          <CourseSearch
            items={courses.map(({ code, en, ar }) => ({ code, en, ar }))}
            lang={lang} placeholder={t.searchPlaceholder} noResults={t.noResults}
          />
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-xl font-semibold">{t.tracks}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tracks.map((tr) => (
            <Link key={tr.slug} href={`/${lang}/track/${tr.slug}`}
              className="rounded-xl border bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow">
              <div className="font-semibold">{lang === "ar" ? tr.ar : tr.en}</div>
              <div className="mt-1 text-sm text-slate-500">{trackCount(tr.slug)} {t.courses}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
