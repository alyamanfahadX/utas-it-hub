"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import QuizQuestion from "@/components/QuizQuestion";
import type { Dict } from "@/lib/i18n";
import { clock, isRight, type Best, type Run } from "@/lib/quizRun";
import type { QuizQuestion as Q } from "@/lib/supabase";

export type Result = { run: Run; score: number; before?: Best; timeUp: boolean };

export default function QuizResult({ result, byId, t, backHref, onMistakes, onRestart }: {
  result: Result; byId: Map<string, Q>; t: Dict; backHref: string; onMistakes: (ids: string[]) => void; onRestart: () => void;
}) {
  const { run, score, before, timeUp } = result;
  const total = run.items.length;
  const missed = run.items.filter((i) => !isRight(i, byId.get(i.id)!)).map((i) => i.id);
  const [onlyMissed, setOnlyMissed] = useState(missed.length > 0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const pct = Math.round((score / total) * 100);
  const mistakesRun = run.scope === "mistakes";
  const isBest = !mistakesRun && before !== undefined && score / total > before.score / before.total;

  // The question may be filtered out of the list, so bring it back before going to it.
  const show = (n: number) => {
    flushSync(() => { if (!missed.includes(run.items[n].id)) setOnlyMissed(false); });
    document.getElementById(`q${n + 1}`)?.scrollIntoView();
  };

  return (
    <div className="max-w-3xl">
      <div className="notebook relative bg-ink px-7 pb-9 pt-7 text-white sm:px-10 sm:pb-11 sm:pt-9">
        <h2 ref={heading} tabIndex={-1} className="font-sans text-base font-normal text-white/80 outline-none">{t.yourScore}</h2>
        <p className="mt-1 text-4xl font-bold tabular-nums">{score} <span className="text-2xl font-normal text-white/80">{t.outOf} {total}</span></p>
        <p className="mt-2 pe-14 text-lg">{mistakesRun && missed.length === 0 ? t.mistakesFixed : pct >= 80 ? t.great : pct >= 50 ? t.good : t.keepGoing}</p>
        <p className="mt-1 pe-14 text-white/80">
          {timeUp ? t.timeUp : <>{t.timeSpent}: <bdi className="tabular-nums">{clock(run.spent)}</bdi></>}
          {isBest && <span className="block text-ribbon">{t.newBest}</span>}
        </p>
        <span aria-hidden className="ribbon absolute -bottom-3 end-8 h-20 w-11 [--notch:11px]" />
      </div>
      <div className="mt-10 flex flex-wrap gap-2">
        {missed.length > 0 && <button type="button" onClick={() => onMistakes(missed)} className="btn btn-solid">{t.retryMistakes} ({missed.length})</button>}
        <button type="button" onClick={onRestart} className={`btn ${missed.length > 0 ? "btn-line" : "btn-solid"}`}>{t.retry}</button>
        <Link href={backHref} className="btn btn-line">{t.backToCourse}</Link>
      </div>

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl">{t.reviewAnswers}</h2>
        {missed.length > 0 && missed.length < total && (
          <div role="group" aria-label={t.reviewAnswers} className="flex gap-1 rounded-xl bg-wash p-1">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" aria-pressed={onlyMissed === v} onClick={() => setOnlyMissed(v)}
                className={`min-h-10 rounded-lg px-4 text-sm font-medium tabular-nums transition-colors ${onlyMissed === v ? "bg-ink text-white" : "text-soft hover:text-ink"}`}>{v ? `${t.onlyMistakes} (${missed.length})` : `${t.allQuestions} (${total})`}</button>
            ))}
          </div>
        )}
      </div>
      <ol className="mt-5 flex flex-wrap gap-1.5">
        {run.items.map((item, i) => {
          const right = isRight(item, byId.get(item.id)!);
          return (
            <li key={item.id}>
              <button type="button" onClick={() => show(i)} aria-label={`${t.question} ${i + 1}: ${right ? t.correct : item.picked === null ? t.notAnswered : t.wrong}`}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold leading-none tabular-nums ${right ? "border-good bg-good text-white" : item.picked === null ? "border-bad bg-white text-bad" : "border-bad bg-bad text-white"}`}>{i + 1}</button>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 divide-y divide-line">
        {run.items.map((item, i) => (!onlyMissed || missed.includes(item.id)) && (
          <div key={item.id} id={`q${i + 1}`} className="scroll-mt-4 py-8 lg:scroll-mt-20">
            <p className="mb-1 text-sm font-medium text-soft" aria-hidden>{t.question} {i + 1}</p>
            <QuizQuestion q={byId.get(item.id)!} n={i + 1} t={t} item={{ ...item, checked: true }} />
          </div>
        ))}
      </div>
    </div>
  );
}
