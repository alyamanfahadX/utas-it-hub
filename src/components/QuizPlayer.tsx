"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { QuizQuestion } from "@/lib/supabase";

const letters = ["A", "B", "C", "D", "E", "F"];

export default function QuizPlayer({ questions, t, backHref }: { questions: QuizQuestion[]; t: Dict; backHref: string }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState(false);
  const [review, setReview] = useState(false);

  if (questions.length === 0) return <div className="card p-8 text-center text-slate-500">{t.noQuizzes}</div>;

  const score = answers.filter((a, i) => a === questions[i].correct_index).length;
  const pct = Math.round((score / questions.length) * 100);

  function restart() {
    setAnswers(questions.map(() => null));
    setIndex(0); setChecked(false); setDone(false); setReview(false);
  }

  if (done) {
    const ring = pct >= 80 ? "text-emerald-500" : pct >= 50 ? "text-amber-500" : "text-rose-500";
    const msg = pct >= 80 ? t.great : pct >= 50 ? t.good : t.keepGoing;
    return (
      <div className="space-y-5">
        <div className="card p-8 text-center">
          <div className="relative mx-auto h-36 w-36">
            <svg viewBox="0 0 36 36" className="h-36 w-36 -rotate-90">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-100" />
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                strokeDasharray={`${pct} 100`} className={ring} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-slate-900">{pct}%</span>
              <span dir="ltr" className="text-sm text-slate-500">{score} / {questions.length}</span>
            </div>
          </div>
          <h2 className="mt-5 text-xl font-bold text-slate-900">{msg}</h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button onClick={restart} className="rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">{t.retry}</button>
            <button onClick={() => setReview((r) => !r)} className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">{t.reviewAnswers}</button>
            <Link href={backHref} className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">{t.backToCourse}</Link>
          </div>
        </div>
        {review && questions.map((q, i) => (
          <QuestionCard key={q.id} q={q} n={i + 1} total={questions.length} t={t} selected={answers[i]} revealed onSelect={() => {}} />
        ))}
      </div>
    );
  }

  const q = questions[index];
  const selected = answers[index];
  const last = index === questions.length - 1;
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="mb-2 flex justify-between text-sm text-slate-500">
          <span>{t.question} {index + 1} {t.of} {questions.length}</span>
          <span dir="ltr">{Math.round((index / questions.length) * 100)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-500" style={{ width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
      </div>
      <QuestionCard q={q} n={index + 1} total={questions.length} t={t} selected={selected} revealed={checked}
        onSelect={(i) => !checked && setAnswers((a) => a.map((v, j) => (j === index ? i : v)))} />
      <div className="flex justify-end">
        {!checked ? (
          <button disabled={selected === null} onClick={() => setChecked(true)} className="rounded-xl bg-brand-600 px-8 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-40">{t.check}</button>
        ) : (
          <button onClick={() => (last ? setDone(true) : (setIndex(index + 1), setChecked(false)))} className="rounded-xl bg-slate-900 px-8 py-3 font-semibold text-white transition hover:bg-slate-700">
            {last ? t.finish : t.next}
          </button>
        )}
      </div>
    </div>
  );
}

function QuestionCard({ q, n, total, t, selected, revealed, onSelect }: {
  q: QuizQuestion; n: number; total: number; t: Dict; selected: number | null; revealed: boolean; onSelect: (i: number) => void;
}) {
  const right = selected === q.correct_index;
  return (
    <div className="card p-6">
      <div className="text-xs font-semibold uppercase tracking-wide text-brand-600">{t.question} {n} / {total}</div>
      <h2 className="mt-2 whitespace-pre-line text-lg font-bold leading-relaxed text-slate-900" dir="auto">{q.question}</h2>
      <div className="mt-5 space-y-2.5">
        {q.options.map((opt, i) => {
          const isSel = selected === i;
          const isCorrect = i === q.correct_index;
          let cls = "border-slate-200 bg-white hover:border-brand-500/50 hover:bg-brand-50/40";
          if (!revealed && isSel) cls = "border-brand-500 bg-brand-50 ring-4 ring-brand-100";
          if (revealed && isCorrect) cls = "border-emerald-500 bg-emerald-50";
          else if (revealed && isSel) cls = "border-rose-400 bg-rose-50";
          else if (revealed) cls = "border-slate-200 bg-white opacity-60";
          return (
            <button key={i} type="button" onClick={() => onSelect(i)} disabled={revealed}
              className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-start transition ${cls}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${revealed && isCorrect ? "bg-emerald-500 text-white" : isSel ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                {revealed && isCorrect ? <CheckIcon className="h-4 w-4" /> : letters[i]}
              </span>
              <span className="font-medium text-slate-800" dir="auto">{opt}</span>
            </button>
          );
        })}
      </div>
      {revealed && (
        <div className={`mt-5 rounded-xl p-4 ${selected === null ? "bg-slate-50" : right ? "bg-emerald-50" : "bg-rose-50"}`}>
          {selected !== null && <div className={`font-bold ${right ? "text-emerald-700" : "text-rose-700"}`}>{right ? t.correct : t.wrong}</div>}
          {q.explanation && (
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700" dir="auto"><span className="font-semibold">{t.explanation}: </span>{q.explanation}</p>
          )}
        </div>
      )}
    </div>
  );
}
