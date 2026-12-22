import Link from "next/link";
import { FileBadge, QuizBadge } from "@/components/FileBadge";
import { DownloadIcon } from "@/components/icons";
import { QuizLink, QuizStatus } from "@/components/QuizStatus";
import { getCourseContent } from "@/lib/content";
import { formatDate, formatSize } from "@/lib/format";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { fileUrl, kinds } from "@/lib/supabase";

export function CourseContentSkeleton() {
  return <div className="space-y-3" aria-hidden><div className="h-9 w-48 rounded-lg bg-wash" />{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-lg bg-wash" />)}</div>;
}

/** Everything published for one course. Kinds with nothing in them collapse into one line at the end. */
export default async function CourseContent({ code, lang, t }: { code: string; lang: Locale; t: Dict }) {
  const { files, quizzes } = await getCourseContent(code);
  const contribute = `/${lang}/contribute?course=${code}`;
  const groups = kinds.map((kind) => ({ kind, list: files.filter((f) => f.kind === kind) }));
  const missing = groups.filter((g) => g.list.length === 0).map((g) => t[({ slides: "slides", summary: "summaries", questions: "questions" } as const)[g.kind]]);

  if (files.length === 0 && quizzes.length === 0) {
    return (
      <section className="self-start rounded-xl bg-wash p-7 sm:p-10">
        <h2 className="text-xl">{t.courseEmpty}</h2>
        <p className="mt-2 max-w-lg text-soft">{t.courseEmptyText}</p>
        <Link href={contribute} className="btn btn-solid mt-6">{t.contribute}</Link>
      </section>
    );
  }

  return (
    <div className="min-w-0 space-y-11">
      {quizzes.length > 0 && (
        <section aria-labelledby="quizzes">
          <h2 id="quizzes" className="mb-4 text-xl">{t.quizzes}</h2>
          <ul className="divide-y divide-line border-y border-line">
            {quizzes.map((q) => (
              <li key={q.id} className="flex items-center gap-4 py-4 max-sm:flex-wrap">
                <QuizBadge label={t.quiz} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium leading-normal [overflow-wrap:anywhere]"><bdi>{q.title}</bdi></h3>
                  <p className="flex flex-wrap gap-x-4 text-sm text-soft"><span>{countOf(lang, "question", q.quiz_questions[0]?.count ?? 0)}</span><QuizStatus quizId={q.id} t={t} /></p>
                </div>
                <QuizLink quizId={q.id} href={`/${lang}/quiz/${q.id}`} t={t} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.map(({ kind, list }) => list.length > 0 && (
        <section key={kind} aria-labelledby={kind}>
          <h2 id={kind} className="mb-4 text-xl">{t[({ slides: "slides", summary: "summaries", questions: "questions" } as const)[kind]]}</h2>
          <ul className="divide-y divide-line border-y border-line">
            {list.map((f) => (
              <li key={f.id} className="flex items-center gap-4 py-4">
                <FileBadge path={f.file_path} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium leading-normal [overflow-wrap:anywhere]"><Link href={`/${lang}/file/${f.id}`} className="hover:text-blue hover:underline"><bdi>{f.title}</bdi></Link></h3>
                  {f.description && <p className="line-clamp-2 text-sm"><bdi>{f.description}</bdi></p>}
                  <p className="text-sm text-soft">{[formatDate(f.created_at, lang), formatSize(f.file_size, lang)].filter(Boolean).join(lang === "ar" ? "، " : ", ")}</p>
                </div>
                <a href={`${fileUrl(f.file_path)}?download=${encodeURIComponent(f.file_name ?? "")}`} className="btn btn-line shrink-0 max-sm:w-11 max-sm:px-0">
                  <DownloadIcon className="h-5 w-5" /><span className="max-sm:sr-only">{t.download}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {missing.length > 0 && (
        <p className="text-soft">{t.stillMissing}: {missing.join(lang === "ar" ? "، " : ", ")}. <Link href={contribute} className="link">{t.beFirst}</Link></p>
      )}
    </div>
  );
}
