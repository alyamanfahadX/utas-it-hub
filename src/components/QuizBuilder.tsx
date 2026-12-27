"use client";
import { useEffect, useState } from "react";
import { Field, isGoodFile, newPath, TitleInput, uploadFile, type CourseOption } from "@/components/ContributeForm";
import type { Dict } from "@/lib/i18n";
import { emptyQuestion, isComplete, parseQuestions, type DraftQuestion } from "@/lib/quizParse";
import { extOf, supabase, type Resource } from "@/lib/supabase";

// Formats the AI can read when a file is uploaded straight from the device.
const aiExts = ["pdf", "pptx", "docx", "xlsx", "txt", "png", "jpg", "jpeg", "webp"];

const letters = ["A", "B", "C", "D", "E", "F"];

export type EditableQuiz = { id: string; course_code: string; title: string; description: string | null; questions: DraftQuestion[] };

/** Team-only quiz builder: a saved quiz is published right away. */
export default function QuizBuilder({ t, courses, defaultCourse, editing, onSaved }: {
  t: Dict; courses: CourseOption[]; defaultCourse?: string;
  /** When set, the builder edits this published quiz instead of creating a new one. */
  editing?: EditableQuiz; onSaved?: () => void;
}) {
  const [questions, setQuestions] = useState<DraftQuestion[]>(editing?.questions.length ? editing.questions : [emptyQuestion()]);
  const [paste, setPaste] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [newId, setNewId] = useState(() => crypto.randomUUID());
  const [checking, setChecking] = useState(false); // after a save was held back, list what is still missing until it is all there
  const missing = questions.flatMap((q, i) => (isComplete(q) ? [] : [i]));
  const [course, setCourse] = useState(editing?.course_code ?? defaultCourse ?? "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [files, setFiles] = useState<Pick<Resource, "id" | "title" | "kind" | "status">[]>([]);
  const [aiFile, setAiFile] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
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

  function pickLocal(file: File | undefined) {
    setAiError("");
    setAiState("idle");
    if (!file) { setLocalFile(null); return; }
    if (!aiExts.includes(extOf(file.name))) { setAiError(t.aiErrors.unsupported); setAiState("error"); return; }
    if (!isGoodFile(file)) { setAiError(t.badFile); setAiState("error"); return; }
    setLocalFile(file);
  }

  async function generate() {
    if (!localFile && !aiFile) return;
    setAiState("working");
    setAiError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      let from: Record<string, string> = { resourceId: aiFile };
      if (localFile) {
        // Large files can't go through the API route (Vercel caps request bodies at 4.5 MB),
        // so the file goes to a temporary storage folder that the API reads and then deletes.
        const uploadPath = await uploadFile(newPath("ai-temp", localFile.name), localFile).catch(() => { throw new Error("upload_failed"); });
        from = { uploadPath, fileName: localFile.name, course };
      }
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ ...from, count: aiCount, language: aiLang }),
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
    setChecking(missing.length > 0);
    if (missing.length > 0) {
      setState("idle");
      document.getElementById(`draft-${missing[0]}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setState("sending");
    try {
      const ready = questions.map((q) => ({ ...q, id: q.id ?? crypto.randomUUID() }));
      // One call saves everything or nothing, so a dropped connection can't empty a live quiz.
      const { error } = await supabase.rpc("save_quiz", {
        p_id: editing?.id ?? newId,
        p_course: String(f.get("course")),
        p_title: String(f.get("title")).trim(),
        p_description: String(f.get("description") ?? "").trim() || null,
        p_questions: ready.map((q) => {
          const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
          return {
            id: q.id,
            question: q.question.trim(),
            options: kept.map((x) => x.o),
            correct_index: kept.findIndex((x) => x.i === q.correct),
            explanation: q.explanation.trim() || null,
          };
        }),
      });
      if (error) throw error;
      setState("done");
      onSaved?.();
      if (editing) { setQuestions(ready); return; }
      setNewId(crypto.randomUUID());
      setQuestions([emptyQuestion()]);
      setTitle("");
      formEl.reset();
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Field label={t.course}>
        <select name="course" required disabled={aiState === "working"} value={course} onChange={(e) => {
          setCourse(e.target.value);
          setFiles([]);
          setAiFile("");
        }} className="field field-select">
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.label}</option>)}
        </select>
      </Field>
      <Field label={t.quizTitle}><TitleInput t={t} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={t.description}><textarea name="description" maxLength={1000} rows={2} defaultValue={editing?.description ?? ""} dir="auto" className="field" /></Field>

      <section aria-labelledby="ai-title" className="space-y-4 rounded-md bg-wash p-5 sm:p-7">
        <div>
          <h3 id="ai-title" className="text-lg">{t.aiTitle}</h3>
          <p className="mt-1 text-soft">{t.aiHint}</p>
        </div>
        {!course ? (
          <p className="font-medium">{t.aiPickCourse}</p>
        ) : (
          <div className="space-y-3">
            {localFile ? (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border-[1.5px] border-line bg-white px-4 py-3">
                <span className="min-w-0 flex-1 truncate font-medium" dir="auto">{localFile.name}</span>
                <button type="button" onClick={() => pickLocal(undefined)} className="btn btn-line btn-small">{t.aiRemoveFile}</button>
              </div>
            ) : files.length > 0 ? (
              <select value={aiFile} onChange={(e) => setAiFile(e.target.value)} aria-label={t.pdfFile} className="field field-select min-w-0">
                {files.map((f) => (
                  <option key={f.id} value={f.id}>{t.kindLabels[f.kind]}: {f.title}{f.status === "pending" ? ` (${t.pending})` : ""}</option>
                ))}
              </select>
            ) : (
              <p className="text-soft">{t.aiNoFiles}</p>
            )}
            {!localFile && (
              <label className="btn btn-line btn-small cursor-pointer">
                {t.aiUploadLocal}
                <input type="file" accept={aiExts.map((e) => `.${e}`).join(",")} className="sr-only"
                  onChange={(e) => { pickLocal(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <select value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} aria-label={t.aiCount} className="field field-select">
                {[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} {t.aiQuestions}</option>)}
              </select>
              <select value={aiLang} onChange={(e) => setAiLang(e.target.value)} aria-label={t.aiLanguage} className="field field-select">
                <option value="auto">{t.aiLangAuto}</option>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
        )}
        <button type="button" onClick={generate} disabled={(!aiFile && !localFile) || !course || aiState === "working" || state === "sending"} className="btn btn-solid">
          {aiState === "working" && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />}
          {aiState === "working" ? t.aiWorking : t.aiGenerate}
        </button>
        {aiState === "error" && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{aiError}</p>}
        <p className="text-sm text-soft">{t.aiReview}</p>
      </section>

      <details className="rounded-md border-[1.5px] border-line p-5">
        <summary className="font-medium">{t.aiOrPaste}</summary>
        <p className="mb-2 mt-3 text-soft">{t.pasteHint}</p>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} dir="auto" aria-label={t.aiOrPaste} placeholder={t.pastePlaceholder.replace(/\\n/g, "\n")} className="field" />
        <button type="button" onClick={importPasted} disabled={!paste.trim()} className="btn btn-line btn-small mt-2">{t.importQuestions}</button>
      </details>

      <p className="text-soft">{t.markCorrect}</p>
      {questions.map((q, i) => (
        <fieldset key={i} id={`draft-${i}`} className={`space-y-3 rounded-xl border-[1.5px] p-5 ${isComplete(q) || !(q.question + q.options.join("")).trim() ? "border-line" : "border-ribbon"}`}>
          <legend className="px-2 text-lg font-bold">{t.question} {i + 1}</legend>
          <textarea value={q.question} onChange={(e) => update(i, { question: e.target.value })} placeholder={t.questionText} aria-label={t.questionText} rows={2} dir="auto" className="field" />
          {q.options.map((o, k) => (
            <div key={k} className="flex items-center gap-2.5">
              <label className="cursor-pointer">
                <input type="radio" name={`correct-${i}`} checked={q.correct === k} onChange={() => update(i, { correct: k })} className="peer sr-only" aria-label={`${t.markCorrect} ${letters[k]}`} />
                <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/40 font-bold leading-none hover:border-ink peer-checked:border-good peer-checked:bg-good peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{letters[k]}</span>
              </label>
              <input value={o} onChange={(e) => update(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`${t.option} ${letters[k]}`} aria-label={`${t.option} ${letters[k]}`} dir="auto" className="field" />
            </div>
          ))}
          <input value={q.explanation} onChange={(e) => update(i, { explanation: e.target.value })} placeholder={t.explanationOptional} aria-label={t.explanationOptional} dir="auto" className="field" />
          <div className="flex flex-wrap gap-2 pt-1">
            {q.options.length < 6 && <button type="button" onClick={() => update(i, { options: [...q.options, ""] })} className="btn btn-line btn-small">{t.addOption}</button>}
            {i > 0 && <button type="button" onClick={() => move(i, -1)} className="btn btn-line btn-small">{t.moveUp}</button>}
            {i < questions.length - 1 && <button type="button" onClick={() => move(i, 1)} className="btn btn-line btn-small">{t.moveDown}</button>}
            {questions.length > 1 && <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} className="btn btn-small bg-bad-wash text-bad hover:bg-bad hover:text-white">{t.removeQuestion}</button>}
          </div>
        </fieldset>
      ))}
      <button type="button" onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])} className="btn btn-line w-full">{t.addQuestion}</button>

      {checking && missing.length > 0 && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.quizIncomplete.replace("{list}", missing.map((i) => i + 1).join(t.listJoin))}</p>}
      {state === "error" && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.quizSaveFailed}</p>}
      {state === "done" && <p role="status" className="rounded-lg bg-good-wash px-4 py-3 font-medium text-good">{editing ? t.quizSaved : t.quizPublished}</p>}
      <button disabled={state === "sending" || aiState === "working"} className="btn btn-solid min-h-13 w-full text-lg">{state === "sending" ? t.sending : editing ? t.saveChanges : t.createQuiz}</button>
    </form>
  );
}
