import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FileBadge } from "@/components/FileBadge";
import { DownloadIcon } from "@/components/icons";
import PageHead from "@/components/PageHead";
import { getCourse } from "@/lib/catalog";
import type { PublicFile } from "@/lib/content";
import { formatDate, formatSize } from "@/lib/format";
import { getDict, isLocale, type Dict } from "@/lib/i18n";
import { fileFamily, fileUrl, officeViewer, supabase } from "@/lib/supabase";

export const metadata: Metadata = { robots: { index: false } };

async function Viewer({ params }: { params: Promise<{ lang: string; id: string }> }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const t: Dict = getDict(lang);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase.from("resources")
    .select("id,course_code,kind,title,description,file_path,file_name,file_size,created_at").eq("id", id).maybeSingle();
  const f = data as PublicFile | null;
  if (!f) notFound();
  const course = getCourse(f.course_code);
  const url = fileUrl(f.file_path);
  const family = fileFamily(f.file_path);
  const download = (
    <a href={`${url}?download=${encodeURIComponent(f.file_name ?? "")}`} className="btn btn-solid"><DownloadIcon className="h-5 w-5" />{t.download}</a>
  );
  return (
    <>
      <PageHead back={{ href: `/${lang}/course/${f.course_code}`, label: <bdi lang="en">{course?.en ?? f.course_code}</bdi> }}
        title={<bdi>{f.title}</bdi>} action={family === "other" ? undefined : download}>
        {f.description && <p className="mb-1 text-ink"><bdi>{f.description}</bdi></p>}
        <p className="text-sm">
          {[t.kindLabels[f.kind], formatDate(f.created_at, lang), formatSize(f.file_size, lang)].filter(Boolean)
            .map((part, i) => <span key={part}>{i > 0 && (lang === "ar" ? "، " : ", ")}<bdi>{part}</bdi></span>)}
        </p>
      </PageHead>
      <div className="page mt-6">
        {(family === "pdf" || family === "office") && (
          <iframe src={family === "pdf" ? url : officeViewer(url)} title={f.title} className="h-[82dvh] w-full rounded-md border-[1.5px] border-line bg-wash" />
        )}
        {family === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={f.title} className="mx-auto max-h-[85dvh] w-auto rounded-md border-[1.5px] border-line" />
        )}
        {family === "other" && (
          <div className="flex flex-col items-start gap-5 rounded-md bg-wash p-7 sm:p-10">
            <FileBadge path={f.file_path} />
            <p>{t.noPreview}</p>
            {download}
          </div>
        )}
      </div>
    </>
  );
}

export default function FilePage({ params }: PageProps<"/[lang]/file/[id]">) {
  return (
    <Suspense fallback={<div className="page pt-12" aria-hidden><div className="h-12 w-2/3 rounded-lg bg-wash" /><div className="mt-8 h-[75dvh] rounded-md bg-wash" /></div>}>
      <Viewer params={params} />
    </Suspense>
  );
}
