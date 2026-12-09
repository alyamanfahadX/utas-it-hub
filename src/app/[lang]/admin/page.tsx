import { notFound } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import { courses } from "@/lib/catalog";
import { getDict, isLocale } from "@/lib/i18n";

export const metadata = { robots: { index: false } };

export default async function AdminPage({ params }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang);
  const options = courses.map((c) => ({ code: c.code, label: lang === "ar" ? c.ar : c.en }));
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">{t.admin}</h1>
      <AdminPanel t={t} courses={options} />
    </div>
  );
}
