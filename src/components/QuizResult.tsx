"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import BlockNumber from "@/components/BlockNumber";
import DoneBook from "@/components/DoneBook";
import QuizQuestion from "@/components/QuizQuestion";
import type { Dict } from "@/lib/i18n";
import { clock, isRight, type Best, type Run } from "@/lib/quizRun";
import type { QuizQuestion as Q } from "@/lib/supabase";

export type Result = { run: Run; score: number; before?: Best; timeUp: boolean };

/** How many answers have been marked so far: the sheet is gone through one bubble at a time, in under a second. */
function useMarking(total: number) {
  const [marked, setMarked] = useState(() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? total : 0));
  useEffect(() => {
    if (marked >= total) return;
    const timer = setTimeout(() => setMarked((n) => n + 1), marked === 0 ? 260 : Math.min(80, 800 / total));
    return () => clearTimeout(timer);
  }, [marked, total]);
  return marked;
}

export default function QuizResult({ result, byId, t, backHref, onMistakes, onRestart }: {
  result: Result; byId: Map<string, Q>; t: Dict; backHref: string; onMistakes: (ids: string[]) => void; onRestart: () => void;
}) {
  const { run, score, before, timeUp } = result;
  const total = run.items.length;
  const right = run.items.map((i) => isRight(i, byId.get(i.id)!));
  const missed = run.items.filter((_, i) => !right[i]).map((i) => i.id);
  const [onlyMissed, setOnlyMissed] = useState(missed.length > 0);
  const marked = useMarking(total);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const pct = Math.round((score / total) * 100);
  const mistakesRun = run.scope === "mistakes";
  const isBest = !mistakesRun && before !== undefined && score / total > before.score / before.total;

  // The question may be filtered out of the list, so bring it back before going to it.
  const show = (n: number) => {
    flushSync(() => { if (right[n]) setOnlyMissed(false); });
    document.getElementById(`q${n + 1}`)?.scrollIntoView();
  };

  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,50rem)_19rem] lg:justify-between">
      <div>
        <DoneBook ribbon={marked >= total}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-medium leading-tight text-haze outline-none">{t.yourScore}<span className="sr-only">: {score} {t.outOf} {total}</span></h2>
          <p aria-hidden className="mt-4 flex items-end gap-4">
            <BlockNumber value={right.slice(0, marked).filter(Boolean).length} className="h-20 sm:h-28" />
            <span className="text-xl leading-none text-haze tabular-nums">{t.outOf} {total}</span>
          </p>
          <p className="mt-7 max-w-[24ch] text-xl font-bold leading-snug">{mistakesRun && missed.length === 0 ? t.mistakesFixed : pct >= 80 ? t.great : pct >= 50 ? t.good : t.keepGoing}</p>
          <p className="mt-1 text-haze">{timeUp ? t.timeUp : <>{t.timeSpent}: <bdi className="tabular-nums">{clock(run.spent)}</bdi></>}</p>
          {isBest && <p className="text-ribbon">{t.newBest}</p>}
        </DoneBook>
        <div className="mt-14 flex flex-wrap gap-2 sm:mt-16">
          {missed.length > 0 && <button type="button" onClick={() => onMistakes(missed)} className="btn btn-solid">{t.retryMistakes} ({missed.length})</button>}
          <button type="button" onClick={onRestart} className={`btn ${missed.length > 0 ? "btn-line" : "btn-solid"}`}>{t.retry}</button>
          <Link href={backHref} className="btn btn-line">{t.backToCourse}</Link>
        </div>
      </div>

      {/* The answer sheet stays where it was during the quiz, and gets marked there. */}
      <div className="rounded-xl bg-wash p-4 sm:p-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <p className="font-medium">{t.answerSheet}</p>
        <ol className="mt-4 flex flex-wrap gap-2">
          {run.items.map((item, i) => {
            const blank = item.picked === null;
            const done = i < marked;
            const fill = done && !blank ? (right[i] ? "bg-good" : "bg-bad") : "";
            return (
              <li key={item.id}>
                <button type="button" onClick={() => show(i)} aria-label={`${t.question} ${i + 1}: ${right[i] ? t.correct : blank ? t.notAnswered : t.wrong}`}
                  className={`relative isolate flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold leading-none tabular-nums ${blank ? (done ? "border-bad bg-white text-bad" : "border-line-2 bg-white text-soft") : `text-white ${done ? "border-transparent" : "border-ink bg-ink"}`}`}>
                  {fill && <span aria-hidden className={`fill-in absolute -inset-0.5 -z-10 rounded-full ${fill}`} />}
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <section aria-labelledby="review" className="min-w-0 border-t-2 border-ink pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="review" className="text-xl">{t.reviewAnswers}</h2>
          {missed.length > 0 && missed.length < total && (
            <div role="group" aria-label={t.reviewAnswers} className="choices">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={onlyMissed === v} onClick={() => setOnlyMissed(v)} className="choice tabular-nums">{v ? `${t.onlyMistakes} (${missed.length})` : `${t.allQuestions} (${total})`}</button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-2 divide-y divide-line">
          {run.items.map((item, i) => (!onlyMissed || !right[i]) && (
            <div key={item.id} id={`q${i + 1}`} className="scroll-mt-4 py-8 lg:scroll-mt-20">
              <p className="mb-1 text-sm font-medium text-soft" aria-hidden>{t.question} {i + 1}</p>
              <QuizQuestion q={byId.get(item.id)!} n={i + 1} t={t} item={{ ...item, checked: true }} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
