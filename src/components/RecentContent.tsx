import Link from "next/link";
import { FileBadge, QuizBadge } from "@/components/FileBadge";
import LoadFailed from "@/components/LoadFailed";
import { getCourse } from "@/lib/catalog";
import { getRecent } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { formatDate } from "@/lib/format";
import { countOf, type Dict, type Locale } from "@/lib/i18n";

/** Newest published files and quizzes, in one list. */
export default async function RecentContent({ lang, t }: { lang: Locale; t: Dict }) {
  const items = await getRecent(6);
  if (!items) return <LoadFailed t={t} />;
  if (items.length === 0) return <p className="text-soft">{t.recentEmpty}</p>;
  return (
    <ul className="border-t border-line">
      {items.map(({ file, quiz, at }) => {
        const entry = file ?? quiz!;
        const course = getCourse(entry.course_code);
        return (
          <li key={entry.id} data-fam={familyOf(entry.course_code)} className="border-b border-line">
            <Link href={file ? `/${lang}/file/${file.id}` : `/${lang}/quiz/${entry.id}`} className="group flex items-center gap-4 py-4 sm:gap-5">
              {file ? <FileBadge path={file.file_path} /> : <QuizBadge label={t.quiz} />}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-medium leading-normal [overflow-wrap:anywhere] group-hover:text-blue sm:text-lg"><bdi>{entry.title}</bdi></span>
                <span className="block text-sm text-soft">
                  {file ? t.kindLabels[file.kind] : countOf(lang, "question", quiz!.total)}
                  {" "}{t.inCourse} <bdi lang="en" className="font-medium text-deep">{course?.en ?? entry.course_code}</bdi>
                </span>
              </span>
              <span className="hidden shrink-0 text-sm text-soft sm:block">{formatDate(at, lang)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentSkeleton() {
  return <div className="grid gap-y-2" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-20 rounded-lg bg-wash" />)}</div>;
}
