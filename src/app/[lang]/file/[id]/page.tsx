import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCourse } from "@/lib/catalog";
import { getDict, isLocale, type Dict, type Locale } from "@/lib/i18n";
import { FileBadge } from "@/components/FileBadge";
import PageHeader, { Container } from "@/components/PageHeader";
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
  const crumbs = [{ label: t.navHome, href: `/${lang}` }, { label: f.course_code, href: `/${lang}/course/${f.course_code}` }, { label: f.title }];
  return (
    <>
      <PageHeader crumbs={crumbs} actions={
        <a href={download} className="btn btn-primary"><DownloadIcon className="h-4 w-4" />{t.download}</a>
      }>
        <div className="flex items-center gap-3">
          <FileBadge path={f.file_path} />
          <span className="text-sm text-slate-500">{t.kindLabels[f.kind]}{course && <> · <bdi>{course.en}</bdi></>}</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{f.title}</h1>
        {f.description && <p className="mt-2 max-w-2xl text-slate-500">{f.description}</p>}
      </PageHeader>
      <Container className="py-6">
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
            <a href={download} className="btn btn-primary">{t.download}</a>
          </div>
        )}
      </Container>
    </>
  );
}

export default function FilePage({ params }: PageProps<"/[lang]/file/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-[80vh] max-w-6xl animate-pulse rounded-xl bg-slate-100" />}>
      <Viewer params={params} />
    </Suspense>
  );
}
