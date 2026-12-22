import Link from "next/link";
import { FileBadge, QuizBadge } from "@/components/FileBadge";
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
    <ul className="grid gap-x-12 border-t border-line lg:grid-cols-2">
      {items.map(({ file, quiz, at }) => {
        const entry = file ?? quiz!;
        const course = getCourse(entry.course_code);
        return (
          <li key={entry.id} data-fam={familyOf(entry.course_code)} className="border-b border-line">
            <Link href={file ? `/${lang}/file/${file.id}` : `/${lang}/quiz/${entry.id}`} className="group flex items-center gap-4 py-4">
              {file ? <FileBadge path={file.file_path} /> : <QuizBadge label={t.quiz} />}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-medium leading-normal [overflow-wrap:anywhere] group-hover:text-blue"><bdi>{entry.title}</bdi></span>
                <span className="block text-sm text-soft">
                  {file ? t.kindLabels[file.kind] : countOf(lang, "question", quiz!.quiz_questions[0]?.count ?? 0)}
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
  return <div className="grid gap-x-12 gap-y-2 lg:grid-cols-2" aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-wash" />)}</div>;
}
