import { notFound } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import PageHead from "@/components/PageHead";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export const metadata = { robots: { index: false } };

export default async function AdminPage({ params }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: c.en }));
  return (
    <>
      <PageHead title={t.admin} />
      <div className="sheet"><div className="page min-h-[60dvh] pb-20 pt-10"><AdminPanel t={t} lang={lang} courses={options} /></div></div>
    </>
  );
}
