import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCourse } from "@/lib/catalog";
import { getDict, isLocale, type Dict, type Locale } from "@/lib/i18n";
import { fileUrl, supabase, type Resource } from "@/lib/supabase";

async function Viewer({ params }: { params: Promise<{ lang: string; id: string }> }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const t: Dict = getDict(lang as Locale);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase.from("resources").select("*").eq("id", id).maybeSingle();
  const f = data as Resource | null;
  if (!f) notFound();
  const course = getCourse(f.course_code);
  const url = fileUrl(f.file_path);
  return (
    <div className="space-y-4">
      <Link href={`/${lang}/course/${f.course_code}`} className="text-sm text-indigo-700">
        ← {course ? (lang === "ar" ? course.ar : course.en) : f.course_code}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{f.title}</h1>
        <a href={`${url}?download=`} className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">{t.download}</a>
      </div>
      <iframe src={url} title={f.title} className="h-[80vh] w-full rounded-xl border bg-white" />
    </div>
  );
}

export default function FilePage({ params }: PageProps<"/[lang]/file/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">...</p>}>
      <Viewer params={params} />
    </Suspense>
  );
}
