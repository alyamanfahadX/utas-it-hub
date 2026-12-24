"use client";
import { useState } from "react";
import { CheckIcon, CrossIcon } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { RunItem } from "@/lib/quizRun";
import { reportReasons, supabase, type QuizQuestion as Q, type ReportReason } from "@/lib/supabase";

const letters = ["A", "B", "C", "D", "E", "F"];

/** One question with its options as bubbles. Once checked it shows the answer, the reason and a way to report it. */
export default function QuizQuestion({ q, n, t, item, onPick, headingRef }: {
  q: Q; n: number; t: Dict; item: RunItem; onPick?: (option: number) => void; headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  const live = onPick !== undefined; // in a list of answers nothing moves
  const { picked, checked } = item;
  const right = picked === q.correct_index;
  return (
    <div>
      <h2 ref={headingRef} tabIndex={-1} dir={dirOf(q.question)} className="whitespace-pre-line scroll-mt-24 font-sans text-xl leading-normal outline-none [text-wrap:pretty]"><span className="sr-only">{t.question} {n}: </span>{q.question}</h2>
      <div className="mt-6 grid gap-2.5" role="group" aria-label={`${t.question} ${n}`}>
        {item.order.map((option, place) => {
          const text = q.options[option];
          const isPicked = picked === option;
          const isAnswer = checked && option === q.correct_index;
          const isMiss = checked && isPicked && !isAnswer;
          const row = isAnswer ? "border-good bg-good-wash" : isMiss ? "border-bad bg-bad-wash" : isPicked ? "border-ink bg-wash" : checked ? "border-line" : "border-line-2 hover:border-ink";
          const bubble = isAnswer ? "border-good text-white" : isMiss ? "border-bad text-white" : isPicked ? "border-ink text-white" : "border-ink/40 text-ink";
          const fill = isAnswer ? "bg-good" : isMiss ? "bg-bad" : isPicked ? "bg-ink" : "";
          return (
            <button key={option} type="button" data-option onClick={() => onPick?.(option)} disabled={checked} aria-pressed={isPicked} dir={dirOf(text)}
              className={`flex w-full items-center gap-4 rounded-lg border-[1.5px] px-4 py-3 text-start transition-colors ${row}`}>
              <span lang="en" className={`relative isolate flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold leading-none ${bubble}`}>
                {fill && <span aria-hidden key={fill} className={`absolute -inset-0.5 -z-10 rounded-full ${fill} ${live ? "fill-in" : ""}`} />}
                {isAnswer ? <CheckIcon className={`h-4.5 w-4.5 ${live ? "pen" : ""}`} strokeWidth={3} /> : isMiss ? <CrossIcon className={`h-4.5 w-4.5 ${live ? "pen" : ""}`} strokeWidth={3} /> : letters[place]}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
              {isAnswer && <span className="sr-only">({t.correct})</span>}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {checked && (
          <div className={`mt-6 ${live ? "arrive" : ""}`}>
            <p className={`text-lg font-bold ${right ? "text-good" : "text-bad"}`}>{right ? t.correct : picked === null ? t.notAnswered : t.wrong}</p>
            {q.explanation && <p dir={dirOf(q.explanation)} className="mt-1 whitespace-pre-line">{q.explanation}</p>}
          </div>
        )}
      </div>
      {checked && <Report key={q.id} questionId={q.id} t={t} />}
    </div>
  );
}

function Report({ questionId, t }: { questionId: string; t: Dict }) {
  const [state, setState] = useState<"closed" | "open" | "sending" | "sent" | "failed">("closed");

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    const { error } = await supabase.rpc("report_question", {
      p_question: questionId, p_reason: String(f.get("reason")) as ReportReason, p_note: String(f.get("note") ?? "").trim() || null,
    });
    setState(error ? "failed" : "sent");
  }

  if (state === "sent") return <p role="status" className="mt-4 text-sm font-medium text-good">{t.reportSent}</p>;
  if (state === "closed") {
    return <button type="button" onClick={() => setState("open")} className="mt-3 inline-flex min-h-11 items-center text-sm text-soft underline decoration-soft/40 underline-offset-4 hover:text-ink">{t.reportQuestion}</button>;
  }
  return (
    <form onSubmit={send} className="mt-4 rounded-xl bg-wash p-5">
      <fieldset>
        <legend className="font-medium">{t.reportTitle}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {reportReasons.map((r, i) => (
            <label key={r} className="cursor-pointer">
              <input type="radio" name="reason" value={r} required defaultChecked={i === 0} className="peer sr-only" />
              <span className="flex min-h-10 items-center rounded-lg border-[1.5px] border-line-2 bg-white px-3.5 text-sm font-medium transition-colors hover:border-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{t.reportReasons[r]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <input name="note" maxLength={500} dir="auto" placeholder={t.reportNote} aria-label={t.reportNote} className="field mt-3" />
      {state === "failed" && <p role="alert" className="mt-3 text-sm font-medium text-bad">{t.reportFailed}</p>}
      <div className="mt-4 flex gap-2">
        <button disabled={state === "sending"} className="btn btn-solid btn-small">{state === "sending" ? t.sending : t.reportSend}</button>
        <button type="button" onClick={() => setState("closed")} className="btn btn-line btn-small">{t.cancel}</button>
      </div>
    </form>
  );
}

/** Lay an option out in the direction of its own text, so the bubble sits where reading starts. */
const dirOf = (text: string) => (/[\u0600-\u06ff]/.test(text.match(/\p{L}/u)?.[0] ?? "") ? "rtl" : "ltr");
