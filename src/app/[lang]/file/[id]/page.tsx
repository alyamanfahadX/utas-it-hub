import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import DeskEnd from "@/components/DeskEnd";
import DownloadLink from "@/components/DownloadLink";
import { FileBadge } from "@/components/FileBadge";
import FileRow from "@/components/FileRow";
import { DownloadIcon } from "@/components/icons";
import LoadFailed from "@/components/LoadFailed";
import PageHead, { PageHeadSkeleton } from "@/components/PageHead";
import PageMotion from "@/components/PageMotion";
import PdfPreview from "@/components/PdfPreview";
import TrackUsage from "@/components/TrackUsage";
import { getCourse } from "@/lib/catalog";
import { getCourseContent, type PublicFile } from "@/lib/content";
import { formatDate, formatSize, uploadedBy } from "@/lib/format";
import { getDict, isLocale, type Dict, type Locale } from "@/lib/i18n";
import { viewUrl } from "@/lib/pdfBytes";
import { fileFamily, fileUrl, officeViewer, supabase } from "@/lib/supabase";

export const metadata: Metadata = { robots: { index: false } };

async function Viewer({ params }: { params: Promise<{ lang: string; id: string }> }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const t: Dict = getDict(lang);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, error } = await supabase.from("resources")
    .select("id,course_code,kind,title,description,file_path,file_name,file_size,submitted_by_name,created_at").eq("id", id).maybeSingle();
  if (error) return <LoadFailed t={t} desk className="page pb-10 pt-14 sm:pt-24" />;
  const f = data as PublicFile | null;
  if (!f) notFound();
  const course = getCourse(f.course_code);
  const url = fileUrl(f.file_path);
  const family = fileFamily(f.file_path);
  const download = (
    <DownloadLink id={f.id} href={`${url}?download=${encodeURIComponent(f.file_name ?? "")}`} className="btn bg-white text-ink hover:bg-haze"><DownloadIcon className="h-5 w-5" />{t.download}</DownloadLink>
  );
  return (
    <>
      <TrackUsage event="file_open" item={f.id} />
      <PageHead back={{ href: `/${lang}/course/${f.course_code}`, label: <bdi lang="en">{course?.en ?? f.course_code}</bdi> }}
        title={<bdi>{f.title}</bdi>} action={family === "other" ? undefined : download}>
        {f.description && <p className="mb-1 text-white"><bdi>{f.description}</bdi></p>}
        <p className="text-sm [overflow-wrap:anywhere]">
          {[t.kindLabels[f.kind], formatDate(f.created_at, lang), formatSize(f.file_size, lang), uploadedBy(f.submitted_by_name, t)].filter(Boolean)
            .map((part, i) => <span key={part}>{i > 0 && t.listJoin}<bdi>{part}</bdi></span>)}
        </p>
      </PageHead>
      <div className="page">
        {family === "pdf" && <PdfPreview url={viewUrl(f.file_path)} title={f.title} t={t} />}
        {family === "office" && <iframe src={officeViewer(url)} title={f.title} className="h-[86dvh] w-full rounded-lg bg-white" />}
        {family === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={f.title} className="mx-auto max-h-[86dvh] w-auto rounded-lg bg-white" />
        )}
        {family === "other" && (
          <div className="flex flex-col items-start gap-5 rounded-lg bg-white p-7 text-ink sm:p-10">
            <FileBadge path={f.file_path} />
            <p>{t.noPreview}</p>
            {download}
          </div>
        )}
      </div>
      <Suspense fallback={null}><SameCourse file={f} lang={lang} t={t} /></Suspense>
    </>
  );
}

/** The rest of the course's files, so finishing one leads to the next. */
async function SameCourse({ file, lang, t }: { file: PublicFile; lang: Locale; t: Dict }) {
  const others = (await getCourseContent(file.course_code))?.files.filter((f) => f.id !== file.id).slice(0, 6);
  if (!others?.length) return <DeskEnd />;
  return (
    <div className="sheet mt-12">
      <section aria-labelledby="same" className="page pb-16 pt-14 sm:pb-20">
        <h2 id="same" className="mb-2 text-2xl">{t.sameCourse}</h2>
        <ul className="grid gap-x-14 lg:grid-cols-2">{others.map((f) => <FileRow key={f.id} file={f} lang={lang} t={t} />)}</ul>
      </section>
    </div>
  );
}

export default function FilePage({ params }: PageProps<"/[lang]/file/[id]">) {
  return (
    <PageMotion>
      <Suspense fallback={<><PageHeadSkeleton /><div className="page" aria-hidden><div className="h-[86dvh] rounded-lg bg-ink-2" /></div></>}>
        <Viewer params={params} />
      </Suspense>
    </PageMotion>
  );
}
