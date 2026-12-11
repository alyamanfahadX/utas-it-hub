import Link from "next/link";
import { notFound } from "next/navigation";
import CourseSearch from "@/components/CourseSearch";
import { ArrowIcon, NoteIcon, SearchIcon, SparkIcon, UploadIcon } from "@/components/icons";
import { courses, levels, majors, tracksForYear, years } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const steps = [
    { icon: SearchIcon, title: t.how1t, desc: t.how1d },
    { icon: NoteIcon, title: t.how2t, desc: t.how2d },
    { icon: UploadIcon, title: t.how3t, desc: t.how3d },
  ];
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-violet-700">
        <div className="hero-grid absolute inset-0" />
        <div className="absolute -top-24 start-1/2 h-72 w-72 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="absolute -bottom-24 end-10 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 pb-24 pt-16 text-center sm:px-6 sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-brand-100 backdrop-blur">
            <SparkIcon className="h-4 w-4" />{t.heroBadge}
          </span>
          <h1 className="mt-6 text-4xl font-bold leading-tight text-white sm:text-6xl sm:leading-tight">
            {t.heroTitle1}
            <br />
            <span className="bg-gradient-to-l from-amber-200 via-pink-200 to-sky-200 bg-clip-text text-transparent">{t.heroTitle2}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-brand-100/90">{t.tagline}</p>
          <div className="mx-auto mt-10 max-w-2xl">
            <CourseSearch items={courses.map(({ code, en, ar }) => ({ code, en, ar }))} lang={lang} placeholder={t.searchPlaceholder} noResults={t.noResults} />
          </div>
          <dl className="mx-auto mt-12 grid max-w-xl grid-cols-3 gap-4 text-white">
            {[[String(courses.length), t.statCourses], [String(majors.length), t.statTracks], ["100%", t.statFree]].map(([v, l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4 backdrop-blur">
                <dt className="text-2xl font-bold sm:text-3xl">{v}</dt>
                <dd className="mt-1 text-xs text-brand-100/80 sm:text-sm">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold text-slate-900">{t.tracks}</h2>
          <p className="mt-2 text-slate-500">{t.tracksSub}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {years.map((y) => {
            const majors = tracksForYear(y);
            const count = courses.filter((c) => c.offerings.some((o) => o.year === y)).length;
            return (
              <Link key={y} href={`/${lang}/year/${y}`} className="card card-hover group flex flex-col p-6">
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-xl font-bold text-white shadow-lg shadow-brand-600/20">{y}</span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{count} {t.courses}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{t.year} {y}</h3>
                <p className="text-sm font-medium text-brand-600" dir="ltr">{levels[y]}</p>
                <div className="mt-3 flex flex-1 flex-wrap content-start gap-1.5" dir="ltr">
                  {majors.map((m) => (
                    <span key={m.slug} className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200">{m.en}</span>
                  ))}
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
                  {majors.length > 1 ? t.chooseMajor : t.browse}<ArrowIcon className="h-4 w-4 transition group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900">{t.howTitle}</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="text-center">
                <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <s.icon className="h-7 w-7" />
                  <span className="absolute -top-2 -end-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-brand-900 px-8 py-12 sm:px-14">
          <div className="hero-grid absolute inset-0 opacity-60" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">{t.ctaTitle}</h2>
              <p className="mt-2 text-slate-300">{t.ctaText}</p>
            </div>
            <Link href={`/${lang}/contribute`} className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-slate-900 transition hover:bg-brand-50">
              <UploadIcon className="h-5 w-5" />{t.contribute}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
