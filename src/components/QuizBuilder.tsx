"use client";
import { useEffect, useState } from "react";
import type { CourseOption } from "@/components/ContributeForm";
import type { Dict } from "@/lib/i18n";
import { emptyQuestion, isComplete, parseQuestions, type DraftQuestion } from "@/lib/quizParse";
import { supabase, type Resource } from "@/lib/supabase";
import { SparkIcon } from "@/components/icons";

const letters = ["A", "B", "C", "D", "E", "F"];
const input = "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

/** Team-only quiz builder: quizzes are published right away by userId. */
export type EditableQuiz = { id: string; course_code: string; title: string; description: string | null; questions: DraftQuestion[] };

export default function QuizBuilder({ t, courses, defaultCourse, userId, editing, onSaved }: {
  t: Dict; courses: CourseOption[]; defaultCourse?: string; userId: string;
  /** When set, the builder edits this published quiz instead of creating a new one. */
  editing?: EditableQuiz; onSaved?: () => void;
}) {
  const [questions, setQuestions] = useState<DraftQuestion[]>(editing?.questions.length ? editing.questions : [emptyQuestion()]);
  const [paste, setPaste] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [course, setCourse] = useState(editing?.course_code ?? defaultCourse ?? "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [files, setFiles] = useState<Pick<Resource, "id" | "title" | "kind" | "status">[]>([]);
  const [aiFile, setAiFile] = useState("");
  const [aiCount, setAiCount] = useState(10);
  const [aiLang, setAiLang] = useState("auto");
  const [aiState, setAiState] = useState<"idle" | "working" | "error">("idle");
  const [aiError, setAiError] = useState("");

  // Files of the chosen course that the AI can turn into a quiz.
  useEffect(() => {
    let active = true;
    if (!course) return;
    supabase.from("resources").select("id,title,kind,status").eq("course_code", course).neq("status", "rejected")
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (active) { setFiles(data ?? []); setAiFile(data?.[0]?.id ?? ""); } });
    return () => { active = false; };
  }, [course]);

  async function generate() {
    if (!aiFile) return;
    setAiState("working");
    setAiError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ resourceId: aiFile, count: aiCount, language: aiLang }),
      });
      const data = await res.json().catch(() => ({ error: "ai_failed" }));
      if (!res.ok) throw new Error(data.error ?? "ai_failed");
      const generated = (data.questions as DraftQuestion[]).map((q) => ({
        ...q, options: q.options.length < 4 ? [...q.options, ...Array(4 - q.options.length).fill("")] : q.options,
      }));
      setQuestions((qs) => [...qs.filter((q) => q.question.trim() || q.options.some((o) => o.trim())), ...generated]);
      if (!title.trim() && data.title) setTitle(data.title);
      setAiState("idle");
    } catch (err) {
      const code = err instanceof Error ? err.message : "ai_failed";
      setAiError((t.aiErrors as Record<string, string>)[code] ?? t.aiErrors.ai_failed);
      setAiState("error");
    }
  }

  const update = (i: number, patch: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const move = (i: number, by: number) =>
    setQuestions((qs) => {
      const next = [...qs];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });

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
      const id = editing?.id ?? crypto.randomUUID();
      const now = new Date().toISOString();
      const fields = {
        course_code: String(f.get("course")),
        title: String(f.get("title")).trim(),
        description: String(f.get("description") ?? "").trim() || null,
      };
      if (editing) {
        const { error } = await supabase.from("quizzes").update(fields).eq("id", id);
        if (error) throw error;
        const { error: de } = await supabase.from("quiz_questions").delete().eq("quiz_id", id);
        if (de) throw de;
      } else {
        const { error } = await supabase.from("quizzes").insert({
          id, ...fields, status: "approved", created_by: userId, reviewed_by: userId, reviewed_at: now,
        });
        if (error) throw error;
      }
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
      onSaved?.();
      if (editing) return;
      setQuestions([emptyQuestion()]);
      setTitle("");
      formEl.reset();
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6 sm:p-8">
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.course}</span>
        <select name="course" required value={course} onChange={(e) => setCourse(e.target.value)} className={input}>
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.quizTitle}</span>
        <input name="title" required minLength={2} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} dir="auto" className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.description}</span>
        <textarea name="description" maxLength={1000} rows={2} defaultValue={editing?.description ?? ""} dir="auto" className={input} />
      </label>

      <div className="space-y-3 rounded-2xl bg-gradient-to-br from-brand-600 to-violet-600 p-5 text-white shadow-lg shadow-brand-600/20">
        <div className="flex items-center gap-2">
          <SparkIcon className="h-5 w-5" />
          <span className="font-bold">{t.aiTitle}</span>
        </div>
        <p className="text-sm text-white/80">{t.aiHint}</p>
        {!course ? (
          <p className="rounded-lg bg-white/10 px-3 py-2 text-sm">{t.aiPickCourse}</p>
        ) : files.length === 0 ? (
          <p className="rounded-lg bg-white/10 px-3 py-2 text-sm">{t.aiNoFiles}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <select value={aiFile} onChange={(e) => setAiFile(e.target.value)} className="rounded-xl border-0 bg-white px-3 py-2.5 text-slate-800">
              {files.map((f) => (
                <option key={f.id} value={f.id}>{t.kindLabels[f.kind]} · {f.title}{f.status === "pending" ? ` (${t.pending})` : ""}</option>
              ))}
            </select>
            <select value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} aria-label={t.aiCount} className="rounded-xl border-0 bg-white px-3 py-2.5 text-slate-800">
              {[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} {t.aiQuestions}</option>)}
            </select>
            <select value={aiLang} onChange={(e) => setAiLang(e.target.value)} aria-label={t.aiLanguage} className="rounded-xl border-0 bg-white px-3 py-2.5 text-slate-800">
              <option value="auto">{t.aiLangAuto}</option>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
        )}
        <button type="button" onClick={generate} disabled={!aiFile || !course || aiState === "working"}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-60">
          {aiState === "working" ? (
            <><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />{t.aiWorking}</>
          ) : (
            <><SparkIcon className="h-4 w-4" />{t.aiGenerate}</>
          )}
        </button>
        {aiState === "error" && <p className="rounded-lg bg-rose-500/20 px-3 py-2 text-sm">{aiError}</p>}
        <p className="text-xs text-white/70">{t.aiReview}</p>
      </div>

      <details className="rounded-xl border border-dashed border-brand-500/40 bg-brand-50/50 p-4">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">{t.aiOrPaste}</summary>
        <div className="mt-3">
        <p className="mb-2 text-sm font-medium text-slate-700">{t.pasteHint}</p>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} dir="auto" placeholder={t.pastePlaceholder.replace(/\\n/g, "\n")} className={`${input} text-sm`} />
        <button type="button" onClick={importPasted} disabled={!paste.trim()} className="mt-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{t.importQuestions}</button>
        </div>
      </details>

      <p className="text-sm text-slate-500">{t.markCorrect}</p>
      {questions.map((q, i) => (
        <fieldset key={i} className={`space-y-3 rounded-2xl border p-4 ${isComplete(q) ? "border-slate-200" : "border-amber-300"}`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-brand-600">{t.question} {i + 1}</span>
            <div className="flex items-center gap-3">
              {i > 0 && (
                <button type="button" onClick={() => move(i, -1)} aria-label={t.moveUp} title={t.moveUp} className="text-slate-500 hover:text-brand-600">↑</button>
              )}
              {i < questions.length - 1 && (
                <button type="button" onClick={() => move(i, 1)} aria-label={t.moveDown} title={t.moveDown} className="text-slate-500 hover:text-brand-600">↓</button>
              )}
              {questions.length > 1 && (
                <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} className="text-sm text-rose-600 hover:underline">{t.removeQuestion}</button>
              )}
            </div>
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

      {state === "error" && <p className="text-rose-700">{t.error}</p>}
      {state === "done" && <p className="text-emerald-700">{editing ? t.quizSaved : t.quizPublished}</p>}
      <button disabled={state === "sending"} className="w-full rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
        {state === "sending" ? t.sending : editing ? t.saveChanges : t.createQuiz}
      </button>
    </form>
  );
}
