"use client";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { ResourceFields, readFields, uploadFile, type CourseOption } from "@/components/ContributeForm";
import QuizBuilder from "@/components/QuizBuilder";
import { FileBadge } from "@/components/FileBadge";
import { fileUrl, supabase, type Quiz, type QuizQuestion, type Resource } from "@/lib/supabase";
import type { Dict } from "@/lib/i18n";

export default function AdminPanel({ t, courses }: { t: Dict; courses: CourseOption[] }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isTeam, setIsTeam] = useState<boolean | null>(null);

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
          <PendingQuizzes t={t} userId={session.user.id} />
          <TeamUpload t={t} courses={courses} userId={session.user.id} />
          <section className="space-y-3">
            <h2 className="text-xl font-semibold">{t.createQuiz}</h2>
            <div className="max-w-3xl"><QuizBuilder t={t} courses={courses} mode="team" userId={session.user.id} /></div>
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
  const input = "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";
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

function PendingQuizzes({ t, userId }: { t: Dict; userId: string }) {
  const [items, setItems] = useState<(Quiz & { quiz_questions: QuizQuestion[] })[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    supabase.from("quizzes").select("*, quiz_questions(*)").eq("status", "pending").order("created_at")
      .then(({ data }) => { if (active) setItems((data ?? []) as (Quiz & { quiz_questions: QuizQuestion[] })[]); });
    return () => { active = false; };
  }, [version]);

  async function review(q: Quiz, approve: boolean) {
    if (approve) {
      await supabase.from("quizzes").update({ status: "approved", reviewed_by: userId, reviewed_at: new Date().toISOString() }).eq("id", q.id);
    } else {
      await supabase.from("quizzes").delete().eq("id", q.id);
    }
    setVersion((v) => v + 1);
  }

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t.quizzes} · {t.pending} ({items.length})</h2>
      {items.length === 0 && <p className="text-slate-500">{t.noPending}</p>}
      {items.map((q) => (
        <div key={q.id} className="card space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">{q.title}</div>
              <div className="text-sm text-slate-500">
                <span dir="ltr">{q.course_code}</span> · {q.quiz_questions.length} {t.questionsCount}
                {(q.submitted_by_name || q.submitted_by_email) && ` · ${t.from}: ${q.submitted_by_name ?? ""} ${q.submitted_by_email ?? ""}`}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setOpen(open === q.id ? null : q.id)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">{t.showQuestions}</button>
              <button onClick={() => review(q, true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">{t.approve}</button>
              <button onClick={() => review(q, false)} className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700">{t.reject}</button>
            </div>
          </div>
          {open === q.id && (
            <ol className="list-decimal space-y-3 ps-6 text-sm">
              {[...q.quiz_questions].sort((a, b) => a.position - b.position).map((qq) => (
                <li key={qq.id}>
                  <div className="font-semibold" dir="auto">{qq.question}</div>
                  <ul className="mt-1 space-y-0.5">
                    {qq.options.map((o, i) => (
                      <li key={i} dir="auto" className={i === qq.correct_index ? "font-semibold text-emerald-700" : "text-slate-600"}>
                        {String.fromCharCode(65 + i)}) {o}{i === qq.correct_index ? " ✓" : ""}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
