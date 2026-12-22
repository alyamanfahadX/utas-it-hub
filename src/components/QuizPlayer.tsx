"use client";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import QuizQuestion from "@/components/QuizQuestion";
import QuizResult, { type Result } from "@/components/QuizResult";
import QuizStart from "@/components/QuizStart";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { clock, finishRun, getSaved, isRight, makeRun, signOf, updateSaved, useSaved, type Run, type RunItem } from "@/lib/quizRun";
import type { QuizQuestion as Q } from "@/lib/supabase";

/** A quiz from start to result. The sitting itself lives in the browser's storage, so it survives a closed tab. */
export default function QuizPlayer({ quizId, questions, lang, t, backHref }: {
  quizId: string; questions: Q[]; lang: Locale; t: Dict; backHref: string;
}) {
  const sign = useMemo(() => signOf(questions), [questions]);
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const stored = useSaved(quizId);
  const run = stored.run?.sign === sign ? stored.run : undefined;
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  if (questions.length === 0) return <p className="rounded-xl bg-wash p-8 text-soft">{t.noQuizzes}</p>;

  const begin = (next: Run) => {
    updateSaved(quizId, (s) => ({ ...s, run: next }));
    setResult(null);
    setPlaying(true);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const beginMistakes = (ids: string[]) => begin(makeRun(questions.filter((q) => ids.includes(q.id)), { mode: "practice", scope: "mistakes", sign }));
  // The same kind of attempt from scratch: mistakes stay the same questions, a shorter set is drawn again.
  const restart = (old: Run) => begin(old.scope === "mistakes"
    ? makeRun(questions.filter((q) => old.items.some((i) => i.id === q.id)), { mode: old.mode, scope: "mistakes", sign })
    : makeRun(questions, { mode: old.mode, count: old.items.length, sign }));
  const leave = () => { setPlaying(false); window.scrollTo({ top: 0, behavior: "instant" }); };
  const finish = (timeUp: boolean) => {
    const last = getSaved(quizId).run;
    if (!last) return;
    setResult({ run: last, timeUp, ...finishRun(quizId, last, byId) });
    setPlaying(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (result) return <QuizResult result={result} byId={byId} t={t} backHref={backHref} onMistakes={beginMistakes} onRestart={() => setResult(null)} />;
  if (playing && run) {
    return <Sitting quizId={quizId} run={run} byId={byId} lang={lang} t={t} onFinish={finish} onRestart={() => restart(run)} onLeave={leave} />;
  }
  const mistakes = stored.mistakes.filter((id) => byId.has(id));
  return (
    <QuizStart total={questions.length} lang={lang} t={t} saved={{ ...stored, run }} mistakes={mistakes.length}
      onStart={(mode, count) => begin(makeRun(questions, { mode, count, sign }))} onResume={() => setPlaying(true)} onRestart={() => { if (run) restart(run); }} onMistakes={() => beginMistakes(mistakes)} />
  );
}

function Sitting({ quizId, run, byId, lang, t, onFinish, onRestart, onLeave }: {
  quizId: string; run: Run; byId: Map<string, Q>; lang: Locale; t: Dict; onFinish: (timeUp: boolean) => void; onRestart: () => void; onLeave: () => void;
}) {
  const exam = run.mode === "exam";
  const item = run.items[run.index];
  const q = byId.get(item.id)!;
  const last = run.index === run.items.length - 1;
  const blank = run.items.filter((i) => i.picked === null).length;
  const [asking, setAsking] = useState<"submit" | "restart" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  const change = (fn: (r: Run) => Run) => updateSaved(quizId, (s) => (s.run ? { ...s, run: fn(s.run) } : s));
  const patch = (p: Partial<RunItem>) => change((r) => ({ ...r, items: r.items.map((v, i) => (i === r.index ? { ...v, ...p } : v)) }));
  const go = (index: number) => { setAsking(null); change((r) => ({ ...r, index })); };
  const submit = () => { if (blank > 0 && asking !== "submit") setAsking("submit"); else onFinish(false); };
  // Practice marks the answer at once; in an exam it can still be changed.
  const pick = (picked: number) => patch({ picked, checked: !exam });
  const restart = () => { setAsking(null); onRestart(); };
  const forward = () => {
    if (exam) { if (last) submit(); else go(run.index + 1); return; }
    if (!item.checked) return;
    if (last) onFinish(false); else go(run.index + 1);
  };

  // Put keyboard and screen reader users at each new question.
  useEffect(() => { heading.current?.focus(); }, [run.index]);
  // A marked option can no longer hold the focus, so hand it to the button that comes next.
  useEffect(() => { if (!exam && item.checked) next.current?.focus({ preventScroll: true }); }, [exam, item.checked]);

  // Practice only counts time while the page is in view; an exam's clock keeps running.
  const tick = useEffectEvent((passed: number) => {
    const add = exam ? passed : Math.min(passed, 2);
    change((r) => ({ ...r, spent: Math.min(r.spent + add, r.limit ?? Infinity) }));
    const now = getSaved(quizId).run;
    if (now && now.limit !== null && now.spent >= now.limit) onFinish(true);
  });
  useEffect(() => {
    let at = Date.now();
    const timer = setInterval(() => { const now = Date.now(); tick((now - at) / 1000); at = now; }, 1000);
    return () => clearInterval(timer);
  }, []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || target.closest("input, textarea, select")) return;
    const place = /^Key[A-F]$/.test(e.code) ? e.code.charCodeAt(3) - 65 : /^(Digit|Numpad)[1-6]$/.test(e.code) ? Number(e.code.at(-1)) - 1 : -1;
    if (place >= 0 && place < item.order.length && !item.checked) { pick(item.order[place]); return; }
    // Enter on a button or link already does what that button says; on an option that is picked it moves on.
    if (e.key !== "Enter" || e.repeat) return;
    const option = target.closest("[data-option]");
    if (option ? option.getAttribute("aria-pressed") !== "true" : target.closest("button, a, summary")) return;
    e.preventDefault();
    forward();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const left = run.limit === null ? null : run.limit - run.spent;
  return (
    <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,48rem)_1fr]">
      <div className="rounded-xl bg-wash p-5 lg:order-last lg:w-72 lg:justify-self-end">
        {left !== null && (
          <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <span className="text-soft">{t.timeLeft}</span>
            <span role="timer" className={`text-xl font-bold leading-none tabular-nums ${left <= 60 ? "text-bad" : ""}`}><bdi>{clock(left)}</bdi></span>
            <span className="sr-only" aria-live="polite">{left <= 60 ? t.lastMinute : ""}</span>
          </div>
        )}
        <ol className="flex flex-wrap gap-1.5">
          {run.items.map((v, i) => {
            const here = i === run.index;
            const right = isRight(v, byId.get(v.id)!);
            const tone = v.checked ? (right ? "border-good bg-good text-white" : "border-bad bg-bad text-white")
              : exam && v.picked !== null ? "border-ink bg-ink text-white" : here ? "border-ink bg-white text-ink" : "border-[#c3c8da] bg-white text-soft";
            const state = [v.checked ? (right ? t.correct : t.wrong) : exam && v.picked !== null ? t.answered : "", v.flagged ? t.flagged : ""].filter(Boolean).join(lang === "ar" ? "، " : ", ");
            const reachable = exam || v.checked || here || (i > 0 && run.items[i - 1].checked);
            return (
              <li key={v.id} className="relative">
                <button type="button" aria-label={`${t.question} ${i + 1}${state && `: ${state}`}`} aria-current={here ? "step" : undefined} disabled={!reachable} onClick={() => go(i)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold leading-none tabular-nums ${tone} ${here ? "outline-2 outline-offset-2 outline-ink" : ""}`}>{i + 1}</button>
                {v.flagged && <span aria-hidden className="ribbon pointer-events-none absolute -top-1 end-0 h-4 w-2.5 [--notch:3px]" />}
              </li>
            );
          })}
        </ol>
        {exam && <button type="button" onClick={submit} className="btn btn-line mt-5 w-full">{t.submitExam}</button>}
        <div className="mt-4 flex flex-wrap justify-between gap-x-4 border-t border-line pt-2 text-sm font-medium">
          <button type="button" onClick={() => { if (run.items.some((i) => i.picked !== null)) setAsking("restart"); else restart(); }} className="min-h-11 underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{t.restart}</button>
          <button type="button" onClick={onLeave} className="min-h-11 underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{t.leaveRun}</button>
        </div>
      </div>
      <div>
        <QuizQuestion key={item.id} q={q} n={run.index + 1} t={t} item={item} headingRef={heading} onPick={pick} />
        <div className="mt-7 flex flex-wrap items-center gap-2">
          {exam && run.index > 0 && <button type="button" onClick={() => go(run.index - 1)} className="btn btn-line">{t.previous}</button>}
          {exam ? (last ? <button type="button" onClick={submit} className="btn btn-solid min-w-40">{t.submitExam}</button> : <button type="button" onClick={forward} className="btn btn-solid min-w-40">{t.next}</button>)
            : <button type="button" ref={next} disabled={!item.checked} onClick={forward} className="btn btn-solid min-w-40">{last ? t.finish : t.next}</button>}
          {exam && <button type="button" aria-pressed={item.flagged} onClick={() => patch({ flagged: !item.flagged })} className="btn text-soft hover:text-ink">{item.flagged ? t.unflag : t.flag}</button>}
        </div>
        {asking && (
          <div key={asking} role="alert" ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="mt-6 scroll-m-6 rounded-xl border-2 border-ink p-5">
            <p className="font-medium">{asking === "submit" ? t.blankLeft.replace("{count}", countOf(lang, "question", blank)) : t.restartWarning}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {asking === "submit" ? (
                <>
                  <button type="button" onClick={() => go(run.items.findIndex((i) => i.picked === null))} className="btn btn-solid btn-small">{t.goToBlank}</button>
                  <button type="button" onClick={() => onFinish(false)} className="btn btn-line btn-small">{t.submitAnyway}</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={restart} className="btn btn-solid btn-small">{t.restart}</button>
                  <button type="button" onClick={() => setAsking(null)} className="btn btn-line btn-small">{t.keepGoingRun}</button>
                </>
              )}
            </div>
          </div>
        )}
        <p className="mt-6 hidden text-sm text-soft [@media(hover:hover)]:lg:block">{t.keysHint}</p>
      </div>
    </div>
  );
}
