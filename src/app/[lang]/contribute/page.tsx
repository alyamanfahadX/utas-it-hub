import { Suspense } from "react";
import { notFound } from "next/navigation";
import ContributeForm from "@/components/ContributeForm";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export default async function ContributePage({ params }: PageProps<"/[lang]/contribute">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: lang === "ar" ? c.ar : c.en }));
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">{t.contribute}</h1>
      <p className="text-slate-600">{t.contributeIntro}</p>
      <Suspense>
        <ContributeForm t={t} courses={options} />
      </Suspense>
    </div>
  );
}
