import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { FileBadge, QuizTag } from "@/components/FileBadge";
import { DownloadIcon } from "@/components/icons";
import { fileUrl, kinds, supabase, type Quiz, type Resource } from "@/lib/supabase";
import type { Dict, Locale } from "@/lib/i18n";

export function CourseFilesSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {[0, 1, 2, 3].map((i) => <div key={i} className="card h-48 animate-pulse bg-slate-100/50" />)}
    </div>
  );
}

function Panel({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-medium text-slate-900">{title}</h2>
        <span className="font-mono text-xs text-slate-400">{count}</span>
      </div>
      {children}
    </section>
  );
}

function Empty({ text, cta, href }: { text: string; cta?: string; href?: string }) {
  return (
    <div className="px-4 py-8 text-center text-sm">
      <p className="text-slate-500">{text}</p>
      {cta && href && <Link href={href} className="mt-1 inline-block text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{cta}</Link>}
    </div>
  );
}

export default async function CourseFiles({ code, lang, t }: { code: string; lang: Locale; t: Dict }) {
  await connection();
  const [{ data }, { data: qd }] = await Promise.all([
    supabase.from("resources").select("*").eq("course_code", code).eq("status", "approved").order("created_at", { ascending: false }),
    supabase.from("quizzes").select("*, quiz_questions(count)").eq("course_code", code).eq("status", "approved").order("created_at", { ascending: false }),
  ]);
  const files = (data ?? []) as Resource[];
  const quizzes = (qd ?? []) as (Quiz & { quiz_questions: { count: number }[] })[];
  const contribute = `/${lang}/contribute?course=${code}`;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {kinds.map((k) => {
        const list = files.filter((f) => f.kind === k);
        return (
          <Panel key={k} title={t.kindLabels[k]} count={list.length}>
            {list.length === 0 ? <Empty text={t.filesSoon} cta={t.beFirst} href={contribute} /> : (
              <ul className="divide-y divide-slate-100">
                {list.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                    <FileBadge path={f.file_path} />
                    <Link href={`/${lang}/file/${f.id}`} className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900">{f.title}</div>
                      {f.description && <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">{f.description}</div>}
                    </Link>
                    <a href={`${fileUrl(f.file_path)}?download=${encodeURIComponent(f.file_name ?? "")}`} aria-label={t.download} title={t.download}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900">
                      <DownloadIcon className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      })}
      <Panel title={t.quizzes} count={quizzes.length}>
        {quizzes.length === 0 ? <Empty text={t.noQuizzes} /> : (
          <ul className="divide-y divide-slate-100">
            {quizzes.map((q) => (
              <li key={q.id}>
                <Link href={`/${lang}/quiz/${q.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                  <QuizTag label="Quiz" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{q.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{q.quiz_questions[0]?.count ?? 0} {t.questionsCount}</div>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-brand-700">{t.startQuiz}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
