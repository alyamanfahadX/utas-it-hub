import Link from "next/link";
import DownloadLink from "@/components/DownloadLink";
import { FileBadge } from "@/components/FileBadge";
import { DownloadIcon } from "@/components/icons";
import type { PublicFile } from "@/lib/content";
import { formatDate, formatSize, uploadedBy } from "@/lib/format";
import type { Dict, Locale } from "@/lib/i18n";
import { fileUrl } from "@/lib/supabase";

/** A published file in a list. The whole row opens it; the button downloads it. */
export default function FileRow({ file: f, lang, t }: { file: PublicFile; lang: Locale; t: Dict }) {
  return (
    <li className="group relative flex items-center gap-4 border-b border-line py-4 sm:gap-5 sm:py-5">
      <FileBadge path={f.file_path} />
      <div className="min-w-0 flex-1">
        <h3 className="font-medium leading-normal [overflow-wrap:anywhere] sm:text-lg"><Link href={`/${lang}/file/${f.id}`} className="after:absolute after:inset-0 group-hover:text-blue"><bdi>{f.title}</bdi></Link></h3>
        {f.description && <p className="line-clamp-2 max-w-2xl"><bdi>{f.description}</bdi></p>}
        <p className="text-sm text-soft [overflow-wrap:anywhere]">{[formatDate(f.created_at, lang), formatSize(f.file_size, lang), uploadedBy(f.submitted_by_name, t)].filter(Boolean).join(t.listJoin)}</p>
      </div>
      <DownloadLink id={f.id} href={`${fileUrl(f.file_path)}?download=${encodeURIComponent(f.file_name ?? "")}`} className="btn btn-line relative shrink-0 max-sm:w-11 max-sm:px-0">
        <DownloadIcon className="h-5 w-5" /><span className="max-sm:sr-only">{t.download}</span>
      </DownloadLink>
    </li>
  );
}
