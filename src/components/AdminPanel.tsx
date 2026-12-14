"use client";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { ResourceFields, readFields, uploadFile, type CourseOption } from "@/components/ContributeForm";
import QuizBuilder, { type EditableQuiz } from "@/components/QuizBuilder";
import { FileBadge } from "@/components/FileBadge";
import { fileUrl, supabase, type QuizQuestion, type Resource } from "@/lib/supabase";
import type { Dict } from "@/lib/i18n";

export default function AdminPanel({ t, courses }: { t: Dict; courses: CourseOption[] }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isTeam, setIsTeam] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<EditableQuiz | null>(null);
  const [quizVersion, setQuizVersion] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase.rpc("is_team_member").then(({ data }) => setIsTeam(Boolean(data)));
  }, [session]);

  if (session === undefined) return <p>{t.loading}</p>;
  if (!session) return <Login t={t} />;
  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{session.user.email}</span>
        <button onClick={() => supabase.auth.signOut()} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">{t.logout}</button>
      </div>
      {isTeam === false && <p className="text-red-700">{t.notTeam}</p>}
      {isTeam && (
        <>
          <PendingQueue t={t} userId={session.user.id} />
          <TeamUpload t={t} courses={courses} userId={session.user.id} />
          <ManageQuizzes t={t} version={quizVersion} onEdit={(q) => { setEditing(q); document.getElementById("quiz-builder")?.scrollIntoView({ behavior: "smooth" }); }} />
          <section id="quiz-builder" className="scroll-mt-24 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{editing ? `${t.editQuiz}: ${editing.title}` : t.createQuiz}</h2>
              {editing && (
                <button onClick={() => setEditing(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">{t.cancelEdit}</button>
              )}
            </div>
            <div className="max-w-3xl">
              <QuizBuilder key={editing?.id ?? "new"} t={t} courses={courses} userId={session.user.id}
                editing={editing ?? undefined} onSaved={() => setQuizVersion((v) => v + 1)} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Login({ t }: { t: Dict }) {
  const [error, setError] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setError(Boolean(error));
  }
  const input = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-slate-100";
  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-sm space-y-3 p-6">
      <input name="email" type="email" required placeholder={t.email} className={input} />
      <input name="password" type="password" required placeholder={t.password} className={input} />
      {error && <p className="text-red-700">{t.error}</p>}
      <button className="w-full rounded-xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700">{t.login}</button>
    </form>
  );
}

function PendingQueue({ t, userId }: { t: Dict; userId: string }) {
  const [items, setItems] = useState<Resource[]>([]);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    supabase.from("resources").select("*").eq("status", "pending").order("created_at")
      .then(({ data }) => { if (active) setItems((data ?? []) as Resource[]); });
    return () => { active = false; };
  }, [version]);

  async function review(r: Resource, status: "approved" | "rejected") {
    await supabase.from("resources")
      .update({ status, reviewed_by: userId, reviewed_at: new Date().toISOString() })
      .eq("id", r.id);
    if (status === "rejected") await supabase.storage.from("resources").remove([r.file_path]);
    load();
  }

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t.pending} ({items.length})</h2>
      {items.length === 0 && <p className="text-slate-500">{t.noPending}</p>}
      {items.map((r) => (
        <div key={r.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <div className="flex items-center gap-2 font-medium"><FileBadge path={r.file_path} />{r.title}</div>
            <div className="text-sm text-slate-500">
              <span dir="ltr">{r.course_code}</span> · {t.kindLabels[r.kind]}
              {(r.submitted_by_name || r.submitted_by_email) && ` · ${t.from}: ${r.submitted_by_name ?? ""} ${r.submitted_by_email ?? ""}`}
            </div>
          </div>
          <div className="flex gap-2">
            <a href={fileUrl(r.file_path)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">{t.view}</a>
            <button onClick={() => review(r, "approved")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">{t.approve}</button>
            <button onClick={() => review(r, "rejected")} className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700">{t.reject}</button>
          </div>
        </div>
      ))}
    </section>
  );
}

function TeamUpload({ t, courses, userId }: { t: Dict; courses: CourseOption[]; userId: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setState("sending");
    try {
      const { file, row } = readFields(new FormData(formEl));
      const file_path = await uploadFile(`files/${row.course_code}`, file);
      const { error } = await supabase.from("resources").insert({
        ...row, file_path, status: "approved", uploaded_by: userId,
        reviewed_by: userId, reviewed_at: new Date().toISOString(),
      });
      if (error) throw error;
      formEl.reset();
      setState("done");
    } catch {
      setState("error");
    }
  }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t.upload}</h2>
      <form onSubmit={onSubmit} className="card max-w-xl space-y-4 p-6">
        <ResourceFields t={t} courses={courses} />
        {state === "done" && <p className="text-green-700">{t.uploaded}</p>}
        {state === "error" && <p className="text-red-700">{t.error}</p>}
        <button disabled={state === "sending"} className="w-full rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
          {state === "sending" ? t.sending : t.upload}
        </button>
      </form>
    </section>
  );
}


type QuizRow = { id: string; course_code: string; title: string; description: string | null; created_at: string; quiz_questions: { count: number }[] };

function ManageQuizzes({ t, version, onEdit }: { t: Dict; version: number; onEdit: (q: EditableQuiz) => void }) {
  const [rows, setRows] = useState<QuizRow[] | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [localVersion, setLocalVersion] = useState(0);

  useEffect(() => {
    let active = true;
    supabase.from("quizzes").select("id,course_code,title,description,created_at,quiz_questions(count)")
      .eq("status", "approved").order("created_at", { ascending: false })
      .then(({ data }) => { if (active) setRows((data as QuizRow[] | null) ?? []); });
    return () => { active = false; };
  }, [version, localVersion]);

  async function edit(q: QuizRow) {
    setBusy(q.id);
    const { data } = await supabase.from("quiz_questions").select("*").eq("quiz_id", q.id).order("position");
    setBusy(null);
    const questions = ((data as QuizQuestion[] | null) ?? []).map((x) => {
      const options = [...x.options];
      while (options.length < 4) options.push("");
      return { question: x.question, options, correct: x.correct_index, explanation: x.explanation ?? "" };
    });
    onEdit({ id: q.id, course_code: q.course_code, title: q.title, description: q.description, questions });
  }

  async function remove(q: QuizRow) {
    if (!window.confirm(t.confirmDeleteQuiz.replace("{title}", q.title))) return;
    setBusy(q.id);
    await supabase.from("quizzes").delete().eq("id", q.id);
    setBusy(null);
    setLocalVersion((v) => v + 1);
  }

  const shown = (rows ?? []).filter((q) => {
    const f = filter.trim().toLowerCase();
    return !f || q.course_code.toLowerCase().includes(f) || q.title.toLowerCase().includes(f);
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t.manageQuizzes}</h2>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t.filterQuizzes} dir="auto"
          className="w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500" />
      </div>
      {rows === null ? <p className="text-slate-500">{t.loading}</p> : shown.length === 0 ? (
        <p className="text-slate-500">{t.noQuizzes}</p>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {shown.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{q.course_code}</span>
              <span className="min-w-0 flex-1 truncate font-medium" dir="auto">{q.title}</span>
              <span className="text-sm text-slate-500">{q.quiz_questions?.[0]?.count ?? 0} {t.aiQuestions}</span>
              <button disabled={busy === q.id} onClick={() => edit(q)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">{t.edit}</button>
              <button disabled={busy === q.id} onClick={() => remove(q)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50">{t.delete}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
