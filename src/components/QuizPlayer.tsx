"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, CrossIcon } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { QuizQuestion } from "@/lib/supabase";

const letters = ["A", "B", "C", "D", "E", "F"];
type Answer = { picked: number | null; checked: boolean };

/** One question at a time, with a bubble sheet that fills in as answers are checked. */
export default function QuizPlayer({ questions, t, backHref }: { questions: QuizQuestion[]; t: Dict; backHref: string }) {
  const blank = () => questions.map((): Answer => ({ picked: null, checked: false }));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>(blank);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After moving on, put keyboard and screen reader users at the new question or the result.
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [index, done]);
  const go = (i: number, finished = false) => { moved.current = true; setIndex(i); setDone(finished); };

  if (questions.length === 0) return <p className="rounded-md bg-wash p-8 text-soft">{t.noQuizzes}</p>;

  const isRight = (i: number) => answers[i].picked === questions[i].correct_index;
  const score = questions.filter((_, i) => isRight(i)).length;
  const pct = Math.round((score / questions.length) * 100);

  const sheet = (
    <ol className="flex flex-wrap gap-1.5">
      {questions.map((q, i) => {
        const { checked } = answers[i];
        const here = !done && i === index;
        const tone = checked ? (isRight(i) ? "border-good bg-good text-white" : "border-bad bg-bad text-white") : here ? "border-ink bg-white text-ink" : "border-[#c3c8da] bg-white text-soft";
        const cls = `flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold leading-none tabular-nums ${tone} ${here ? "outline-2 outline-offset-2 outline-ink" : ""}`;
        const label = `${t.question} ${i + 1}${checked ? `: ${isRight(i) ? t.correct : t.wrong}` : ""}`;
        return (
          <li key={q.id}>
            {done ? <a href={`#q${i + 1}`} aria-label={label} className={cls}>{i + 1}</a>
              : <button type="button" aria-label={label} aria-current={here ? "step" : undefined} disabled={!checked && !here && !(i > 0 && answers[i - 1].checked)}
                onClick={() => go(i)} className={cls}>{i + 1}</button>}
          </li>
        );
      })}
    </ol>
  );

  if (done) {
    return (
      <div className="max-w-3xl">
        <div className="notebook relative bg-ink px-7 pb-9 pt-7 text-white sm:px-10 sm:pb-11 sm:pt-9">
          <h2 ref={heading} tabIndex={-1} className="font-sans text-base font-normal text-white/80 outline-none">{t.yourScore}</h2>
          <p className="mt-1 text-4xl font-bold tabular-nums">{score} <span className="text-2xl font-normal text-white/80">{t.outOf} {questions.length}</span></p>
          <p className="mt-2 text-lg">{pct >= 80 ? t.great : pct >= 50 ? t.good : t.keepGoing}</p>
          <span aria-hidden className="ribbon absolute -bottom-3 end-8 h-20 w-11 [--notch:11px]" />
        </div>
        <div className="mt-10">{sheet}</div>
        <div className="mt-8 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setAnswers(blank()); go(0); }} className="btn btn-solid">{t.retry}</button>
          <Link href={backHref} className="btn btn-line">{t.backToCourse}</Link>
        </div>
        <h2 className="mt-14 text-xl">{t.reviewAnswers}</h2>
        <div className="mt-2 divide-y divide-line">
          {questions.map((q, i) => <div key={q.id} id={`q${i + 1}`} className="scroll-mt-4 py-8"><Question q={q} n={i + 1} t={t} answer={{ ...answers[i], checked: true }} /></div>)}
        </div>
      </div>
    );
  }

  const answer = answers[index];
  const last = index === questions.length - 1;
  const set = (patch: Partial<Answer>) => setAnswers((a) => a.map((v, j) => (j === index ? { ...v, ...patch } : v)));
  return (
    <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,48rem)_1fr]">
      <div className="rounded-xl bg-wash p-5 lg:order-last lg:w-72 lg:justify-self-end">{sheet}</div>
      <div>
        <Question q={questions[index]} n={index + 1} t={t} answer={answer} headingRef={heading} onPick={(picked) => set({ picked })} />
        <div className="mt-7">
          {answer.checked
            ? <button type="button" onClick={() => (last ? go(index, true) : go(index + 1))} className="btn btn-solid min-w-40">{last ? t.finish : t.next}</button>
            : <button type="button" disabled={answer.picked === null} onClick={() => set({ checked: true })} className="btn btn-solid min-w-40">{t.check}</button>}
        </div>
      </div>
    </div>
  );

}

function Question({ q, n, t, answer, onPick, headingRef }: {
  q: QuizQuestion; n: number; t: Dict; answer: Answer; onPick?: (i: number) => void; headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  const { picked, checked } = answer;
  const right = picked === q.correct_index;
  return (
    <div>
      <h2 ref={headingRef} tabIndex={-1} dir={dirOf(q.question)} className="whitespace-pre-line font-sans text-lg leading-normal outline-none [text-wrap:pretty] sm:text-xl"><span className="sr-only">{t.question} {n}: </span>{q.question}</h2>
      <div className="mt-5 grid gap-2" role="group" aria-label={`${t.question} ${n}`}>
        {q.options.map((opt, i) => {
          const isPicked = picked === i;
          const isAnswer = checked && i === q.correct_index;
          const isMiss = checked && isPicked && !isAnswer;
          const row = isAnswer ? "border-good bg-good-wash" : isMiss ? "border-bad bg-bad-wash" : isPicked ? "border-ink bg-wash" : checked ? "border-line" : "border-[#c3c8da] hover:border-ink";
          const bubble = isAnswer ? "border-good bg-good text-white" : isMiss ? "border-bad bg-bad text-white" : isPicked ? "border-ink bg-ink text-white" : "border-ink/40 text-ink";
          return (
            <button key={i} type="button" onClick={() => onPick?.(i)} disabled={checked} aria-pressed={isPicked} dir={dirOf(opt)}
              className={`flex w-full items-center gap-4 rounded-lg border-[1.5px] px-4 py-3 text-start transition-colors ${row}`}>
              <span lang="en" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold leading-none ${bubble}`}>
                {isAnswer ? <CheckIcon className="h-4.5 w-4.5" strokeWidth={3} /> : isMiss ? <CrossIcon className="h-4.5 w-4.5" strokeWidth={3} /> : letters[i]}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{opt}</span>
              {isAnswer && <span className="sr-only">({t.correct})</span>}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {checked && (
          <div className="mt-5">
            {picked !== null && <p className={`font-bold ${right ? "text-good" : "text-bad"}`}>{right ? t.correct : t.wrong}</p>}
            {q.explanation && <p dir={dirOf(q.explanation)} className="mt-1 whitespace-pre-line">{q.explanation}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Lay an option out in the direction of its own text, so the bubble sits where reading starts. */
const dirOf = (text: string) => (/[\u0600-\u06ff]/.test(text.match(/\p{L}/u)?.[0] ?? "") ? "rtl" : "ltr");
