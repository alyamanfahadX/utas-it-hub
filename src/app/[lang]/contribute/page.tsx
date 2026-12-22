import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import ContributeForm from "@/components/ContributeForm";
import PageHead from "@/components/PageHead";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/contribute">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDict(lang).contribute } : {};
}

export default async function ContributePage({ params }: PageProps<"/[lang]/contribute">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: c.en }));
  return (
    <>
      <PageHead title={t.contribute}><p className="text-lg">{t.contributeIntro}</p></PageHead>
      <div className="page mt-10 grid sm:mt-14 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,42rem)_minmax(0,26rem)] lg:justify-between">
        <Suspense fallback={<div className="h-[40rem] rounded-md bg-wash" aria-hidden />}>
          <ContributeForm t={t} courses={options} lang={lang} />
        </Suspense>
        <section aria-labelledby="next" className="rounded-xl bg-wash p-6 sm:p-8 lg:self-start">
          <h2 id="next" className="text-lg">{t.afterSend}</h2>
          <ol className="mt-5">
            {[t.afterSend1, t.afterSend2, t.afterSend3].map((step, i) => (
              <li key={i} className="relative flex gap-4 pb-6 last:pb-0 not-last:before:absolute not-last:before:bottom-0 not-last:before:start-4 not-last:before:top-8 not-last:before:w-px not-last:before:bg-[#c3c8da]">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold leading-none tabular-nums text-white">{i + 1}</span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
