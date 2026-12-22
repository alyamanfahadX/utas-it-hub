"use client";
import { useState } from "react";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { minutesFor, type Mode, type Saved } from "@/lib/quizRun";

/** Before a quiz: pick up an unfinished attempt, or choose how to do a new one. */
export default function QuizStart({ total, lang, t, saved, mistakes, onStart, onResume, onRestart, onMistakes }: {
  total: number; lang: Locale; t: Dict; saved: Saved; mistakes: number;
  onStart: (mode: Mode, count: number) => void; onResume: () => void; onRestart: () => void; onMistakes: () => void;
}) {
  const [mode, setMode] = useState<Mode>("practice");
  const [count, setCount] = useState(total);
  const counts = [...[5, 10, 20, 30].filter((n) => n < total), total];
  const { run, best } = saved;
  const modes = [["practice", t.practice, t.practiceText], ["exam", t.exam, t.examText]] as const;
  const outOf = (score: number, of: number) => `${score} ${t.outOf} ${of}`;

  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,48rem)_1fr]">
      <div>
        {run && (
          <section aria-labelledby="unfinished" className="on-dark mb-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-xl bg-ink p-6 text-white sm:px-8">
            <div>
              <h2 id="unfinished" className="text-lg">{t.unfinished}</h2>
              <p className="text-white/80">{run.scope === "mistakes" ? t.reviewMistakes : run.mode === "exam" ? t.exam : t.practice}{lang === "ar" ? "، " : ". "}{t.resumeAt.replace("{n}", String(run.index + 1)).replace("{total}", String(run.items.length))}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onResume} className="btn min-w-32 bg-ribbon text-ink hover:bg-white">{t.resume}</button>
              <button type="button" onClick={onRestart} className="btn border-[1.5px] border-white/50 text-white hover:border-white">{t.restart}</button>
            </div>
          </section>
        )}
        <fieldset>
          <legend className="text-xl font-bold">{t.howToSolve}</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {modes.map(([value, label, text]) => (
              <label key={value} className="cursor-pointer">
                <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="peer sr-only" />
                <span className="block h-full rounded-xl border-2 border-line p-5 transition-colors hover:border-soft peer-checked:border-ink peer-checked:bg-wash peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">
                  <span className="block text-lg font-bold">{label}</span>
                  <span className="mt-1 block text-soft">{text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {counts.length > 1 && (
          <fieldset className="mt-8">
            <legend className="font-bold">{t.howMany}</legend>
            <div className="mt-3 flex w-fit flex-wrap gap-1 rounded-xl bg-wash p-1">
              {counts.map((n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name="count" value={n} checked={count === n} onChange={() => setCount(n)} className="peer sr-only" />
                  <span className="flex min-h-11 min-w-14 items-center justify-center rounded-lg px-4 font-medium tabular-nums text-soft transition-colors hover:text-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{n === total ? `${t.allQuestions} (${n})` : n}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={() => onStart(mode, count)} className="btn btn-solid min-h-13 px-8 text-lg max-sm:w-full">{mode === "exam" ? t.startExam : t.startPractice}</button>
          <p className="text-soft">{countOf(lang, "question", count)}{mode === "exam" && <>{lang === "ar" ? "، " : ", "}{countOf(lang, "minute", minutesFor(count))}</>}</p>
        </div>
      </div>
      {(best || mistakes > 0) && (
        <aside aria-labelledby="mine" className="rounded-xl bg-wash p-6 sm:p-7">
          <h2 id="mine" className="text-lg">{t.onThisDevice}</h2>
          {best && (
            <dl className="mt-4 flex gap-10">
              <div><dt className="text-sm text-soft">{t.bestScore}</dt><dd className="text-xl font-bold tabular-nums">{outOf(best.score, best.total)}</dd></div>
              <div><dt className="text-sm text-soft">{t.tries}</dt><dd className="text-xl font-bold tabular-nums">{saved.tries}</dd></div>
            </dl>
          )}
          {mistakes > 0 && (
            <div className="mt-5 border-t border-line pt-5">
              <p className="text-soft">{t.mistakesText}</p>
              <button type="button" onClick={onMistakes} className="btn btn-line mt-3">{t.reviewMistakes} ({mistakes})</button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
