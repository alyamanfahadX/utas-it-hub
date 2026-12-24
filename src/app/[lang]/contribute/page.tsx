import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import BlockNumber from "@/components/BlockNumber";
import ContributeForm from "@/components/ContributeForm";
import PageHead from "@/components/PageHead";
import PageMotion from "@/components/PageMotion";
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
    <PageMotion>
      <PageHead title={t.contribute}><p className="max-w-2xl sm:text-lg">{t.contributeIntro}</p></PageHead>
      <div className="sheet">
        <div className="page grid gap-x-16 gap-y-14 pb-20 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,44rem)_minmax(0,24rem)] lg:justify-between">
          <Suspense fallback={<div className="h-[40rem] rounded-xl bg-wash" aria-hidden />}>
            <ContributeForm t={t} courses={options} lang={lang} />
          </Suspense>
          <section aria-labelledby="next" className="border-t-2 border-ink pt-5 lg:sticky lg:top-24 lg:self-start">
            <h2 id="next" className="text-xl">{t.afterSend}</h2>
            <ol className="mt-6">
              {[t.afterSend1, t.afterSend2, t.afterSend3].map((step, i) => (
                <li key={i} className="relative flex gap-5 pb-8 last:pb-0 not-last:before:absolute not-last:before:bottom-1 not-last:before:start-[0.8125rem] not-last:before:top-9 not-last:before:w-0.5 not-last:before:bg-line">
                  <span className="flex h-7 w-7 shrink-0 justify-center"><BlockNumber value={i + 1} className="h-7" /></span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </PageMotion>
  );
}
