import { Suspense } from "react";
import { notFound } from "next/navigation";
import ContributeTabs from "@/components/ContributeTabs";
import PageHeader from "@/components/PageHeader";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export default async function ContributePage({ params }: PageProps<"/[lang]/contribute">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: lang === "ar" ? c.ar : c.en }));
  return (
    <>
      <PageHeader back={`/${lang}`} backLabel={t.back}>
        <h1 className="text-3xl font-bold text-white sm:text-4xl">{t.contribute}</h1>
        <p className="mt-2 max-w-2xl text-brand-100">{t.contributeIntro}</p>
      </PageHeader>
      <div className="relative z-10 mx-auto -mt-6 max-w-3xl px-4 pb-16 sm:px-6">
        <Suspense>
          <ContributeTabs t={t} courses={options} />
        </Suspense>
      </div>
    </>
  );
}
