"use client";
import { useId, useState } from "react";
import BlockNumber from "@/components/BlockNumber";
import { BubbleIcon, ClockIcon } from "@/components/icons";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { minutesFor, type Mode, type Saved } from "@/lib/quizRun";

/** Before a quiz: pick up an unfinished attempt, or choose how to do a new one. */
export default function QuizStart({ total, lang, t, saved, mistakes, request, onStart, onResume, onRestart, onMistakes }: {
  total: number; lang: Locale; t: Dict; saved: Saved; mistakes: number;
  /** Practice needs the answers from the start, so it waits for them. */
  request: "idle" | "loading" | "failed";
  onStart: (mode: Mode, count: number) => void; onResume: () => void; onRestart: () => void; onMistakes: () => void;
}) {
  const [mode, setMode] = useState<Mode>("practice");
  const [count, setCount] = useState(total);
  const id = useId(); // another quiz can still be in the document, hidden, so the names of the groups have to differ
  const counts = [...[5, 10, 20, 30].filter((n) => n < total), total];
  const { run, best } = saved;
  const waiting = request === "loading";
  const modes = [["practice", t.practice, t.practiceText, BubbleIcon], ["exam", t.exam, t.examText, ClockIcon]] as const;

  return (
    <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,50rem)_minmax(0,20rem)] lg:justify-between">
      <div>
        {run && (
          <section aria-labelledby="unfinished" className="on-dark notebook mb-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 bg-ink p-6 text-white sm:px-8">
            <div>
              <h2 id="unfinished" className="text-lg">{t.unfinished}</h2>
              <p className="text-haze">{run.scope === "mistakes" ? t.reviewMistakes : run.mode === "exam" ? t.exam : t.practice}{lang === "ar" ? "، " : ". "}{t.resumeAt.replace("{n}", String(run.index + 1)).replace("{total}", String(run.items.length))}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={waiting} onClick={onResume} className="btn min-w-32 bg-white text-ink hover:bg-haze">{t.resume}</button>
              <button type="button" disabled={waiting} onClick={onRestart} className="btn btn-desk">{t.restart}</button>
            </div>
          </section>
        )}
        <fieldset>
          <legend className="text-2xl font-bold">{t.howToSolve}</legend>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {modes.map(([value, label, text, Icon]) => (
              <label key={value} className="group/mode relative grid cursor-pointer">
                <input type="radio" name={`${id}mode`} value={value} checked={mode === value} onChange={() => setMode(value)} className="peer sr-only" />
                <span className="notebook block border-2 border-line-2 p-6 pe-16 transition-colors hover:border-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">
                  <Icon className="h-9 w-9" strokeWidth={1.75} />
                  <span className="mt-5 block text-xl font-bold leading-tight">{label}</span>
                  <span className="mt-2 block text-soft group-has-checked/mode:text-haze">{text}</span>
                </span>
                <span aria-hidden className="absolute end-5 top-0 h-16 w-8 overflow-clip">
                  <span className="ribbon block h-full -translate-y-full transition-transform duration-(--move) ease-out [--notch:9px] group-has-checked/mode:translate-y-0" />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {counts.length > 1 && (
          <fieldset className="mt-10">
            <legend className="text-lg font-bold">{t.howMany}</legend>
            <div className="choices mt-3 w-fit">
              {counts.map((n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name={`${id}count`} value={n} checked={count === n} onChange={() => setCount(n)} className="peer sr-only" />
                  <span className="choice min-w-14 tabular-nums">{n === total ? `${t.allQuestions} (${n})` : n}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" disabled={waiting} onClick={() => onStart(mode, count)} className={`btn btn-solid min-h-14 px-9 text-lg max-sm:w-full ${waiting ? "working disabled:opacity-100" : ""}`}>{waiting ? t.loading : mode === "exam" ? t.startExam : t.startPractice}</button>
          <p className="text-soft">{countOf(lang, "question", count)}{mode === "exam" && <>{t.listJoin}{countOf(lang, "minute", minutesFor(count))}</>}</p>
        </div>
        {request === "failed" && <p role="alert" ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="mt-5 scroll-m-6 rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.practiceFailed}</p>}
      </div>
      {(best || mistakes > 0) && (
        <aside aria-labelledby="mine" className="border-t-2 border-ink pt-5">
          <h2 id="mine" className="text-lg">{t.onThisDevice}</h2>
          {best && (
            <dl className="mt-5 flex items-end justify-between gap-8">
              <div><dt className="text-sm text-soft">{t.bestScore}</dt><dd className="mt-2 flex items-end gap-2.5"><BlockNumber value={best.score} className="h-12" /><span className="sr-only">{best.score}</span><span className="leading-none text-soft tabular-nums">{t.outOf} {best.total}</span></dd></div>
              <div><dt className="text-sm text-soft">{t.tries}</dt><dd className="mt-2"><BlockNumber value={saved.tries} className="h-12" /><span className="sr-only">{saved.tries}</span></dd></div>
            </dl>
          )}
          {mistakes > 0 && (
            <div className="mt-7 border-t border-line pt-5">
              <p className="text-soft">{t.mistakesText}</p>
              <button type="button" disabled={waiting} onClick={onMistakes} className="btn btn-line mt-4">{t.reviewMistakes} ({mistakes})</button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
