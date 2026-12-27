"use client";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import QuizQuestion from "@/components/QuizQuestion";
import QuizResult, { type Result } from "@/components/QuizResult";
import QuizStart from "@/components/QuizStart";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { loadAnswers } from "@/lib/quizAnswers";
import { clock, finishRun, getSaved, isRight, makeRun, trimRun, updateSaved, useSaved, type Mode, type Run, type RunItem } from "@/lib/quizRun";
import { signOf } from "@/lib/quizSign";
import type { QuizQuestion as Q } from "@/lib/supabase";
import { trackUsage } from "@/lib/usage";

/** A quiz from start to result. The sitting itself lives in the browser's storage, so it survives a closed tab. */
export default function QuizPlayer({ quizId, questions, lang, t, backHref }: {
  quizId: string; questions: Q[]; lang: Locale; t: Dict; backHref: string;
}) {
  const sign = useMemo(() => signOf(questions), [questions]);
  // The same questions with their answers. Empty until those are due: at the start of a practice, or when an exam is handed in.
  const [answered, setAnswered] = useState<Q[] | null>(null);
  const byId = useMemo(() => new Map([...questions, ...(answered ?? [])].map((q) => [q.id, q])), [questions, answered]);
  const stored = useSaved(quizId);
  const run = stored.run?.sign === sign ? stored.run : undefined;
  const [playing, setPlaying] = useState(false);
  const [attempt, setAttempt] = useState(0); // starting over is a new sitting, so its clock starts over too
  const [result, setResult] = useState<Result | null>(null);
  const [handedIn, setHandedIn] = useState<{ timeUp: boolean } | null>(null); // an exam waiting for its answers
  const [request, setRequest] = useState<"idle" | "loading" | "failed">("idle");
  const latest = useRef(0); // leaving, or asking again, drops the request before it
  const box = useRef<HTMLDivElement>(null);
  // Next.js keeps a page you leave, only hidden. Coming back starts from the first screen, which offers to pick up where you stopped.
  useLayoutEffect(() => () => { latest.current += 1; setPlaying(false); setResult(null); setHandedIn(null); setRequest("idle"); }, []);
  // Each new step starts from the top. On small screens that is the top of the paper, past the quiz's title.
  const toTop = () => window.scrollTo({ top: window.innerWidth < 1024 && box.current ? box.current.getBoundingClientRect().top + window.scrollY - 20 : 0, behavior: "instant" });

  if (questions.length === 0) return <p className="rounded-xl bg-wash p-8 text-soft">{t.noQuizzes}</p>;

  const withAnswers = async (then: (all: Q[]) => void) => {
    latest.current += 1;
    const mine = latest.current;
    setRequest("loading");
    const all = await loadAnswers(quizId, questions);
    if (latest.current !== mine) return;
    setRequest(all ? "idle" : "failed");
    if (all) { setAnswered(all); then(all); }
  };
  const practise = (then: (all: Q[]) => void) => { if (answered) then(answered); else void withAnswers(then); };

  const begin = (next: Run) => {
    if (next.mode === "exam") { latest.current += 1; setAnswered(null); setRequest("idle"); }
    if (next.scope === "quiz") trackUsage("quiz_start", quizId);
    updateSaved(quizId, (s) => ({ ...s, run: next }));
    setResult(null);
    setAttempt((n) => n + 1);
    setPlaying(true);
    toTop();
  };
  const start = (mode: Mode, count: number) => {
    if (mode === "exam") begin(makeRun(questions, { mode, count, sign }));
    else practise((all) => begin(makeRun(all, { mode, count, sign })));
  };
  const beginMistakes = (ids: string[]) => practise((all) => begin(makeRun(all.filter((q) => ids.includes(q.id)), { mode: "practice", scope: "mistakes", sign })));
  // The same kind of attempt from scratch: mistakes stay the same questions, a shorter set is drawn again.
  const restart = (old: Run) => { if (old.scope === "mistakes") beginMistakes(old.items.map((i) => i.id)); else start(old.mode, old.items.length); };
  const resume = (saved: Run) => {
    const go = () => { setPlaying(true); toTop(); };
    if (saved.mode === "exam") { setAnswered(null); go(); }
    else practise((all) => { if (trimRun(quizId, all)) go(); });
  };
  const leave = () => { setPlaying(false); toTop(); };
  const mark = (all: Q[], timeUp: boolean) => {
    const last = trimRun(quizId, all);
    setHandedIn(null);
    setPlaying(false);
    toTop();
    if (!last) return;
    if (last.scope === "quiz") trackUsage("quiz_finish", quizId);
    setResult({ run: last, timeUp, ...finishRun(quizId, last, all) });
  };
  // The attempt stays saved until its answers arrive, so a lost connection loses nothing.
  const finish = (timeUp: boolean) => {
    if (run?.mode === "practice" && answered) { mark(answered, timeUp); return; }
    setHandedIn({ timeUp });
    void withAnswers((all) => mark(all, timeUp));
  };

  const mistakes = stored.mistakes.filter((id) => byId.has(id));
  return (
    <div ref={box}>
      {result ? <QuizResult result={result} byId={byId} t={t} backHref={backHref} onMistakes={beginMistakes} onRestart={() => { setResult(null); toTop(); }} />
        : playing && run && handedIn ? <HandedIn t={t} failed={request === "failed"} onRetry={() => finish(handedIn.timeUp)} onBack={handedIn.timeUp ? undefined : () => { setHandedIn(null); setRequest("idle"); }} />
        : playing && run && (run.mode === "exam" || answered) ? <Sitting key={attempt} quizId={quizId} run={run} byId={byId} lang={lang} t={t} onFinish={finish} onRestart={() => restart(run)} onLeave={leave} />
        : <QuizStart total={questions.length} lang={lang} t={t} saved={{ ...stored, run }} mistakes={mistakes.length} request={request}
            onStart={start} onResume={() => { if (run) resume(run); }} onRestart={() => { if (run) restart(run); }} onMistakes={() => beginMistakes(mistakes)} />}
    </div>
  );
}

/** Between handing in an exam and its result. */
function HandedIn({ t, failed, onRetry, onBack }: { t: Dict; failed: boolean; onRetry: () => void; onBack?: () => void }) {
  if (!failed) return <p role="status" className="rounded-xl bg-wash p-8 font-medium">{t.marking}</p>;
  return (
    <div role="alert" className="rounded-xl border-2 border-ink p-5 sm:p-8">
      <p className="font-medium">{t.markingFailed}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onRetry} className="btn btn-solid">{t.tryAgain}</button>
        {onBack && <button type="button" onClick={onBack} className="btn btn-line">{t.resume}</button>}
      </div>
    </div>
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
  const [turn, setTurn] = useState(1); // which way the next question comes in from
  const [sheet, setSheet] = useState(false); // the answer sheet folds away on small screens
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  const change = (fn: (r: Run) => Run) => updateSaved(quizId, (s) => (s.run ? { ...s, run: fn(s.run) } : s));
  const patch = (p: Partial<RunItem>) => change((r) => ({ ...r, items: r.items.map((v, i) => (i === r.index ? { ...v, ...p } : v)) }));
  const go = (index: number) => {
    setAsking(null);
    setSheet(false);
    setTurn(index < run.index ? -1 : 1);
    change((r) => r.items[index] ? { ...r, index } : r);
  };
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
  const marks = run.items.map((v) => (v.checked ? (isRight(v, byId.get(v.id)!) ? "right" : "wrong") : exam && v.picked !== null ? "answered" : "open"));
  return (
    <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,50rem)_19rem] lg:justify-between">
      <div className="rounded-xl bg-wash p-4 sm:p-5 lg:sticky lg:top-24 lg:order-last">
        <div className="flex items-center justify-between gap-4">
          <p className="font-medium tabular-nums">{t.question} {run.index + 1} {t.outOf} {run.items.length}</p>
          {left !== null && (
            <>
              <span className="sr-only">{t.timeLeft}</span>
              <span role="timer" className={`text-xl font-bold leading-none tabular-nums ${left <= 60 ? "text-bad" : ""}`}><bdi>{clock(left)}</bdi></span>
              <span className="sr-only" aria-live="polite">{left <= 60 ? t.lastMinute : ""}</span>
            </>
          )}
          <button type="button" onClick={() => setSheet(!sheet)} aria-expanded={sheet} aria-controls="answer-sheet" className="btn btn-line btn-small min-h-11 lg:hidden">{sheet ? t.close : t.answerSheet}</button>
        </div>
        <div aria-hidden className="mt-3 flex gap-[3px] lg:hidden">
          {marks.map((m, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${m === "right" ? "bg-good" : m === "wrong" ? "bg-bad" : m === "answered" || i === run.index ? "bg-ink" : "bg-line-2"}`} />)}
        </div>
        <div id="answer-sheet" className={sheet ? "open-down" : "max-lg:hidden"}>
          <ol className="mt-5 flex flex-wrap gap-2">
            {run.items.map((v, i) => {
              const here = i === run.index;
              const mark = marks[i];
              const tone = mark === "right" ? "border-good bg-good text-white" : mark === "wrong" ? "border-bad bg-bad text-white"
                : mark === "answered" ? "border-ink bg-ink text-white" : here ? "border-ink bg-white text-ink" : "border-line-2 bg-white text-soft";
              const state = [mark === "right" ? t.correct : mark === "wrong" ? t.wrong : mark === "answered" ? t.answered : "", v.flagged ? t.flagged : ""].filter(Boolean).join(t.listJoin);
              const reachable = exam || v.checked || here || (i > 0 && run.items[i - 1].checked);
              return (
                <li key={v.id} className="relative">
                  <button type="button" aria-label={`${t.question} ${i + 1}${state && `: ${state}`}`} aria-current={here ? "step" : undefined} disabled={!reachable} onClick={() => go(i)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold leading-none tabular-nums transition-colors ${tone} ${here ? "outline-2 outline-offset-2 outline-ink" : ""}`}>{i + 1}</button>
                  {v.flagged && <span aria-hidden className="ribbon-slot pointer-events-none absolute -top-1 end-0 h-4 w-2.5"><span className="ribbon block h-full [--notch:3px]" /></span>}
                </li>
              );
            })}
          </ol>
          {exam && <button type="button" onClick={submit} className="btn btn-line mt-6 w-full">{t.submitExam}</button>}
          <div className="mt-5 flex flex-wrap justify-between gap-x-4 border-t border-line pt-2 text-sm font-medium">
            <button type="button" onClick={() => { setSheet(false); if (run.items.some((i) => i.picked !== null)) setAsking("restart"); else restart(); }} className="min-h-11 underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{t.restart}</button>
            <button type="button" onClick={onLeave} className="min-h-11 underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{t.leaveRun}</button>
          </div>
        </div>
      </div>
      <div className="min-w-0">
        <div key={item.id} className="turn" style={{ "--turn": turn } as React.CSSProperties}><QuizQuestion q={q} n={run.index + 1} t={t} item={item} headingRef={heading} onPick={pick} /></div>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          {exam && run.index > 0 && <button type="button" onClick={() => go(run.index - 1)} className="btn btn-line">{t.previous}</button>}
          {exam ? (last ? <button type="button" onClick={submit} className="btn btn-solid min-w-40">{t.submitExam}</button> : <button type="button" onClick={forward} className="btn btn-solid min-w-40">{t.next}</button>)
            : <button type="button" ref={next} disabled={!item.checked} onClick={forward} className="btn btn-solid min-w-40">{last ? t.finish : t.next}</button>}
          {exam && <button type="button" aria-pressed={item.flagged} onClick={() => patch({ flagged: !item.flagged })} className="btn text-soft hover:text-ink">{item.flagged ? t.unflag : t.flag}</button>}
        </div>
        {(asking === "restart" || (asking === "submit" && blank > 0)) && (
          <div key={asking} role="alert" ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="arrive mt-6 scroll-m-6 rounded-xl border-2 border-ink p-5">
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
