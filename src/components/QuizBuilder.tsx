"use client";
import { useState } from "react";
import type { CourseOption } from "@/components/ContributeForm";
import type { Dict } from "@/lib/i18n";
import { emptyQuestion, isComplete, parseQuestions, type DraftQuestion } from "@/lib/quizParse";
import { supabase } from "@/lib/supabase";

const letters = ["A", "B", "C", "D", "E", "F"];
const input = "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

/** mode "student": quiz goes to review. mode "team": published right away by userId. */
export default function QuizBuilder({ t, courses, defaultCourse, mode, userId }: {
  t: Dict; courses: CourseOption[]; defaultCourse?: string; mode: "student" | "team"; userId?: string;
}) {
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [paste, setPaste] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  const update = (i: number, patch: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  function importPasted() {
    const parsed = parseQuestions(paste);
    if (parsed.length === 0) return;
    setQuestions((qs) => [...qs.filter((q) => q.question.trim() || q.options.some((o) => o.trim())), ...parsed]);
    setPaste("");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const ready = questions.filter(isComplete);
    if (ready.length === 0 || ready.length !== questions.length) { setState("error"); return; }
    setState("sending");
    try {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const { error } = await supabase.from("quizzes").insert({
        id,
        course_code: String(f.get("course")),
        title: String(f.get("title")).trim(),
        description: String(f.get("description") ?? "").trim() || null,
        ...(mode === "team"
          ? { status: "approved", created_by: userId, reviewed_by: userId, reviewed_at: now }
          : {
              status: "pending",
              submitted_by_name: String(f.get("name") ?? "").trim() || null,
              submitted_by_email: String(f.get("email") ?? "").trim() || null,
            }),
      });
      if (error) throw error;
      const rows = ready.map((q, position) => {
        const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
        return {
          quiz_id: id,
          position,
          question: q.question.trim(),
          options: kept.map((x) => x.o),
          correct_index: kept.findIndex((x) => x.i === q.correct),
          explanation: q.explanation.trim() || null,
        };
      });
      const { error: qe } = await supabase.from("quiz_questions").insert(rows);
      if (qe) throw qe;
      setState("done");
      setQuestions([emptyQuestion()]);
      formEl.reset();
    } catch {
      setState("error");
    }
  }

  if (state === "done" && mode === "student")
    return <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center font-medium text-emerald-800">{t.quizThanks}</p>;

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6 sm:p-8">
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.course}</span>
        <select name="course" required defaultValue={defaultCourse ?? ""} className={input}>
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.quizTitle}</span>
        <input name="title" required minLength={2} maxLength={200} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.description}</span>
        <textarea name="description" maxLength={1000} rows={2} className={input} />
      </label>

      <div className="rounded-xl border border-dashed border-brand-500/40 bg-brand-50/50 p-4">
        <p className="mb-2 text-sm font-medium text-slate-700">{t.pasteHint}</p>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} dir="auto" placeholder={t.pastePlaceholder.replace(/\\n/g, "\n")} className={`${input} text-sm`} />
        <button type="button" onClick={importPasted} disabled={!paste.trim()} className="mt-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{t.importQuestions}</button>
      </div>

      <p className="text-sm text-slate-500">{t.markCorrect}</p>
      {questions.map((q, i) => (
        <fieldset key={i} className={`space-y-3 rounded-2xl border p-4 ${isComplete(q) ? "border-slate-200" : "border-amber-300"}`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-brand-600">{t.question} {i + 1}</span>
            {questions.length > 1 && (
              <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} className="text-sm text-rose-600 hover:underline">{t.removeQuestion}</button>
            )}
          </div>
          <textarea value={q.question} onChange={(e) => update(i, { question: e.target.value })} placeholder={t.questionText} rows={2} dir="auto" className={input} />
          {q.options.map((o, k) => (
            <div key={k} className="flex items-center gap-2">
              <input type="radio" name={`correct-${i}`} checked={q.correct === k} onChange={() => update(i, { correct: k })} className="h-5 w-5 accent-emerald-600" aria-label={t.markCorrect} />
              <span className="w-5 text-sm font-bold text-slate-400">{letters[k]}</span>
              <input value={o} onChange={(e) => update(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`${t.option} ${letters[k]}`} dir="auto"
                className={`${input} ${q.correct === k ? "border-emerald-400 bg-emerald-50" : ""}`} />
            </div>
          ))}
          {q.options.length < 6 && (
            <button type="button" onClick={() => update(i, { options: [...q.options, ""] })} className="text-sm text-brand-600 hover:underline">+ {t.addOption}</button>
          )}
          <input value={q.explanation} onChange={(e) => update(i, { explanation: e.target.value })} placeholder={t.explanationOptional} dir="auto" className={input} />
        </fieldset>
      ))}
      <button type="button" onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])} className="w-full rounded-xl border-2 border-dashed border-slate-300 py-3 font-semibold text-slate-600 hover:border-brand-500 hover:text-brand-600">
        + {t.addQuestion}
      </button>

      {mode === "student" && (
        <>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">{t.yourName}</span>
            <input name="name" maxLength={100} className={input} />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">{t.yourEmail}</span>
            <input name="email" type="email" maxLength={200} className={input} />
          </label>
        </>
      )}
      {state === "error" && <p className="text-rose-700">{t.error}</p>}
      {state === "done" && <p className="text-emerald-700">{t.quizPublished}</p>}
      <button disabled={state === "sending"} className="w-full rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
        {state === "sending" ? t.sending : mode === "team" ? t.createQuiz : t.submitQuiz}
      </button>
    </form>
  );
}
