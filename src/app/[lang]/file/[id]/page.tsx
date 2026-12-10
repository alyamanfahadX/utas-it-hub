import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCourse } from "@/lib/catalog";
import { getDict, isLocale, type Dict, type Locale } from "@/lib/i18n";
import { FileBadge } from "@/components/FileBadge";
import { DownloadIcon } from "@/components/icons";
import { fileFamily, fileUrl, officeViewer, supabase, type Resource } from "@/lib/supabase";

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
  const family = fileFamily(f.file_path);
  const download = `${url}?download=${encodeURIComponent(f.file_name ?? "")}`;
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
      <Link href={`/${lang}/course/${f.course_code}`} className="text-sm font-medium text-brand-600 hover:underline">
        ← {course ? (lang === "ar" ? course.ar : course.en) : f.course_code}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileBadge path={f.file_path} />
          <h1 className="text-2xl font-bold text-slate-900">{f.title}</h1>
        </div>
        <a href={download} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
          <DownloadIcon className="h-5 w-5" />{t.download}
        </a>
      </div>
      {f.description && <p className="text-slate-600">{f.description}</p>}
      {family === "pdf" && <iframe src={url} title={f.title} className="card h-[80vh] w-full" />}
      {family === "office" && <iframe src={officeViewer(url)} title={f.title} className="card h-[80vh] w-full" />}
      {family === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={f.title} className="card mx-auto max-h-[85vh] w-auto" />
      )}
      {family === "other" && (
        <div className="card flex flex-col items-center gap-4 p-12 text-center">
          <FileBadge path={f.file_path} size="lg" />
          <p className="text-slate-500">{t.noPreview}</p>
          <a href={download} className="rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">{t.download}</a>
        </div>
      )}
    </div>
  );
}

export default function FilePage({ params }: PageProps<"/[lang]/file/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-[80vh] max-w-6xl animate-pulse rounded-2xl bg-slate-100" />}>
      <Viewer params={params} />
    </Suspense>
  );
}
