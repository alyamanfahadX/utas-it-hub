import Link from "next/link";
import { connection } from "next/server";
import { FileBadge, QuizTag } from "@/components/FileBadge";
import { getCourse } from "@/lib/catalog";
import type { Dict, Locale } from "@/lib/i18n";
import { supabase, type Quiz, type Resource } from "@/lib/supabase";

export function timeAgo(iso: string, lang: Locale) {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, sec] of steps) if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), unit);
  return rtf.format(0, "minute");
}

function Panel({ title, children, count }: { title: string; children: React.ReactNode; count?: number }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-medium text-slate-900">{title}</h2>
        {count !== undefined && <span className="font-mono text-xs text-slate-400">{count}</span>}
      </div>
      {children}
    </section>
  );
}

export function HomeActivitySkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <div className="card h-72 animate-pulse bg-slate-100/50" />
      <div className="card h-72 animate-pulse bg-slate-100/50" />
    </div>
  );
}

/** Latest approved files and quizzes. */
export default async function HomeActivity({ lang, t }: { lang: Locale; t: Dict }) {
  await connection();
  const [{ data: fd }, { data: qd }] = await Promise.all([
    supabase.from("resources").select("*").eq("status", "approved").order("created_at", { ascending: false }).limit(6),
    supabase.from("quizzes").select("*, quiz_questions(count)").eq("status", "approved").order("created_at", { ascending: false }).limit(5),
  ]);
  const files = (fd ?? []) as Resource[];
  const quizzes = (qd ?? []) as (Quiz & { quiz_questions: { count: number }[] })[];
  const empty = <p className="px-4 py-10 text-center text-sm text-slate-500">{t.noRecent}</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Panel title={t.recentFiles}>
        {files.length === 0 ? empty : (
          <ul className="divide-y divide-slate-100">
            {files.map((f) => (
              <li key={f.id}>
                <Link href={`/${lang}/file/${f.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                  <FileBadge path={f.file_path} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{f.title}</div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">
                      <span dir="ltr" className="font-mono">{f.course_code}</span> · {t.kindLabels[f.kind]}
                      {getCourse(f.course_code) && <> · <bdi>{getCourse(f.course_code)!.en}</bdi></>}
                    </div>
                  </div>
                  <span className="hidden shrink-0 text-xs text-slate-400 sm:block">{timeAgo(f.created_at, lang)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={t.latestQuizzes}>
        {quizzes.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">{t.noQuizzes}</p> : (
          <ul className="divide-y divide-slate-100">
            {quizzes.map((q) => (
              <li key={q.id}>
                <Link href={`/${lang}/quiz/${q.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                  <QuizTag label="Quiz" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{q.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <span dir="ltr" className="font-mono">{q.course_code}</span> · {q.quiz_questions[0]?.count ?? 0} {t.questionsCount}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
