import Link from "next/link";
import { FileBadge } from "@/components/FileBadge";
import { getCourse } from "@/lib/catalog";
import { getRecent } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { formatDate } from "@/lib/format";
import { countOf, type Dict, type Locale } from "@/lib/i18n";

/** Newest published files and quizzes, in one list. */
export default async function RecentContent({ lang, t }: { lang: Locale; t: Dict }) {
  const items = await getRecent(6);
  if (items.length === 0) return <p className="text-soft">{t.recentEmpty}</p>;
  return (
    <ul className="divide-y-[1.5px] divide-line border-y-[1.5px] border-line">
      {items.map(({ file, quiz, at }) => {
        const entry = file ?? quiz!;
        const course = getCourse(entry.course_code);
        return (
          <li key={entry.id} data-fam={familyOf(entry.course_code)}>
            <Link href={file ? `/${lang}/file/${file.id}` : `/${lang}/quiz/${entry.id}`} className="group flex items-center gap-4 py-3.5">
              <span className="notebook h-12 w-9 shrink-0 bg-cover-fam" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold leading-snug [overflow-wrap:anywhere] group-hover:text-blue"><bdi>{entry.title}</bdi></span>
                <span className="block text-sm text-soft">
                  {file ? t.kindLabels[file.kind] : countOf(lang, "question", quiz!.quiz_questions[0]?.count ?? 0)}
                  {" "}{t.inCourse} <bdi lang="en">{course?.en ?? entry.course_code}</bdi>
                </span>
              </span>
              <span className="hidden shrink-0 text-sm text-soft sm:block">{formatDate(at, lang)}</span>
              {file ? <FileBadge path={file.file_path} /> : <span lang="en" className="inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-sm bg-ink text-[0.9375rem] font-bold leading-none text-white">{t.quiz}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentSkeleton() {
  return <div className="space-y-2" aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="h-[4.75rem] rounded-lg bg-wash" />)}</div>;
}
