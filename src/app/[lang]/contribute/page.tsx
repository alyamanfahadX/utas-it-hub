import { Suspense } from "react";
import { notFound } from "next/navigation";
import ContributeForm from "@/components/ContributeForm";
import PageHeader, { Container } from "@/components/PageHeader";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export default async function ContributePage({ params }: PageProps<"/[lang]/contribute">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: c.en }));
  return (
    <>
      <PageHeader crumbs={[{ label: t.navHome, href: `/${lang}` }, { label: t.contribute }]}>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{t.contribute}</h1>
        <p className="mt-2 max-w-2xl text-slate-500">{t.contributeIntro}</p>
      </PageHeader>
      <Container className="max-w-2xl py-8">
        <Suspense>
          <ContributeForm t={t} courses={options} />
        </Suspense>
      </Container>
    </>
  );
}
