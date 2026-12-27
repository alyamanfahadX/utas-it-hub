"use client";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { BadFileError, Field, ResourceFields, readFields, uploadFile, type CourseOption } from "@/components/ContributeForm";
import QuizBuilder, { type EditableQuiz } from "@/components/QuizBuilder";
import { FileBadge } from "@/components/FileBadge";
import ManageFiles from "@/components/ManageFiles";
import UsageStats from "@/components/UsageStats";
import { fileUrl, supabase, type QuizQuestion, type ReportReason, type Resource } from "@/lib/supabase";
import type { Dict, Locale } from "@/lib/i18n";

export default function AdminPanel({ t, lang, courses }: { t: Dict; lang: Locale; courses: CourseOption[] }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isTeam, setIsTeam] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<EditableQuiz | null>(null);
  const [quizVersion, setQuizVersion] = useState(0);
  const [tab, setTab] = useState<"pending" | "stats" | "upload" | "files" | "quizzes" | "builder">("pending");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase.rpc("is_team_member").then(({ data }) => setIsTeam(Boolean(data)));
  }, [session]);

  if (session === undefined) return <p className="text-soft">{t.loading}</p>;
  if (!session) return <Login t={t} />;
  const tabs = [["pending", t.tabPending], ["stats", t.tabStats], ["upload", t.upload], ["files", t.tabFiles], ["quizzes", t.tabQuizzes], ["builder", editing ? t.editQuiz : t.createQuiz]] as const;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span dir="ltr" className="text-soft">{session.user.email}</span>
        <button onClick={() => supabase.auth.signOut()} className="btn btn-line btn-small">{t.logout}</button>
      </div>
      {isTeam === false && <p role="alert" className="mt-6 rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.notTeam}</p>}
      {isTeam && (
        <>
          <div role="tablist" aria-label={t.admin} className="mt-6 flex gap-1 overflow-x-auto border-b-[1.5px] border-line">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={tab === key} aria-controls={`panel-${key}`} onClick={() => setTab(key)}
                className={`-mb-[1.5px] min-h-12 whitespace-nowrap border-b-4 px-4 font-medium ${tab === key ? "border-ink text-ink" : "border-transparent text-soft hover:text-ink"}`}>{label}</button>
            ))}
          </div>
          {/* Panels stay mounted so a half-written quiz survives a tab change. */}
          <div className="mt-8">
            <div role="tabpanel" id="panel-pending" aria-labelledby="tab-pending" hidden={tab !== "pending"}><PendingQueue t={t} userId={session.user.id} /></div>
            <div role="tabpanel" id="panel-stats" aria-labelledby="tab-stats" hidden={tab !== "stats"}>{tab === "stats" && <UsageStats t={t} lang={lang} courses={courses} />}</div>
            <div role="tabpanel" id="panel-upload" aria-labelledby="tab-upload" hidden={tab !== "upload"}><TeamUpload t={t} courses={courses} userId={session.user.id} /></div>
            <div role="tabpanel" id="panel-files" aria-labelledby="tab-files" hidden={tab !== "files"}>{tab === "files" && <ManageFiles t={t} lang={lang} courses={courses} />}</div>
            <div role="tabpanel" id="panel-quizzes" aria-labelledby="tab-quizzes" hidden={tab !== "quizzes"}>
              <ManageQuizzes t={t} version={quizVersion} onEdit={(q) => { setEditing(q); setTab("builder"); }} />
            </div>
            <div role="tabpanel" id="panel-builder" aria-labelledby="tab-builder" hidden={tab !== "builder"} className="max-w-3xl">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl">{editing ? <>{t.editQuiz}: <bdi>{editing.title}</bdi></> : t.createQuiz}</h2>
                {editing && <button onClick={() => setEditing(null)} className="btn btn-line btn-small">{t.cancelEdit}</button>}
              </div>
              <QuizBuilder key={editing?.id ?? "new"} t={t} courses={courses}
                editing={editing ?? undefined} onSaved={() => setQuizVersion((v) => v + 1)} />
            </div>
          </div>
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
  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-5">
      <Field label={t.email}><input name="email" type="email" required autoComplete="username" dir="ltr" className="field" /></Field>
      <Field label={t.password}><input name="password" type="password" required autoComplete="current-password" dir="ltr" className="field" /></Field>
      {error && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{t.loginError}</p>}
      <button className="btn btn-solid w-full">{t.login}</button>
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
    <section>
      <h2 className="text-xl">{t.pending}{items.length > 0 && ` (${items.length})`}</h2>
      {items.length === 0 && <p className="mt-3 text-soft">{t.noPending}</p>}
      <ul className={items.length ? "mt-4 divide-y divide-line border-y border-line" : ""}>
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
              <FileBadge path={r.file_path} />
              <div className="min-w-0">
                <p className="font-medium leading-snug [overflow-wrap:anywhere]"><bdi>{r.title}</bdi></p>
                <p className="text-sm text-soft">{t.kindLabels[r.kind]} {t.inCourse} <bdi lang="en">{r.course_code}</bdi></p>
                {(r.submitted_by_name || r.submitted_by_email) && <p className="text-sm text-soft">{t.from}: <bdi>{[r.submitted_by_name, r.submitted_by_email].filter(Boolean).join(" ")}</bdi></p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={fileUrl(r.file_path)} target="_blank" rel="noreferrer" className="btn btn-line btn-small">{t.view}</a>
              <button onClick={() => review(r, "approved")} className="btn btn-small bg-good text-white hover:bg-good/85">{t.approve}</button>
              <button onClick={() => review(r, "rejected")} className="btn btn-small bg-bad-wash text-bad hover:bg-bad hover:text-white">{t.reject}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const UPLOADER = "utas-it-hub:uploader"; // the name last used on this device, so it is typed once

function TeamUpload({ t, courses, userId }: { t: Dict; courses: CourseOption[]; userId: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "badFile">("idle");
  const [name, setName] = useState(() => { try { return localStorage.getItem(UPLOADER) ?? ""; } catch { return ""; } });
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setState("sending");
    try {
      const { file, row } = readFields(new FormData(formEl));
      const file_path = await uploadFile(`files/${row.course_code}`, file);
      const { error } = await supabase.from("resources").insert({
        ...row, file_path, status: "approved", uploaded_by: userId, submitted_by_name: name.trim() || null,
        reviewed_by: userId, reviewed_at: new Date().toISOString(),
      });
      if (error) throw error;
      try { localStorage.setItem(UPLOADER, name.trim()); } catch { /* storage blocked: type it again next time */ }
      formEl.reset();
      setState("done");
    } catch (err) {
      setState(err instanceof BadFileError ? "badFile" : "error");
    }
  }
  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <ResourceFields t={t} courses={courses} />
      <Field label={t.uploaderName}><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} dir="auto" className="field" /></Field>
      {state === "done" && <p role="status" className="rounded-lg bg-good-wash px-4 py-3 font-medium text-good">{t.uploaded}</p>}
      {(state === "error" || state === "badFile") && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{state === "badFile" ? t.badFile : t.error}</p>}
      <button disabled={state === "sending"} className="btn btn-solid min-w-48">{state === "sending" ? t.sending : t.upload}</button>
    </form>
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
      return { id: x.id, question: x.question, options, correct: x.correct_index, explanation: x.explanation ?? "" };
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
    <section>
      <Reports t={t} version={version} busy={busy} onEdit={(quizId) => { const q = rows?.find((r) => r.id === quizId); if (q) edit(q); }} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{t.manageQuizzes}</h2>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t.filterQuizzes} aria-label={t.filterQuizzes} dir="auto" className="field sm:w-72" />
      </div>
      {rows === null ? <p className="mt-4 text-soft">{t.loading}</p> : shown.length === 0 ? (
        <p className="mt-4 text-soft">{t.noQuizzes}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {shown.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium leading-snug [overflow-wrap:anywhere]"><bdi>{q.title}</bdi></p>
                <p className="text-sm text-soft"><bdi lang="en">{q.course_code}</bdi>, {q.quiz_questions?.[0]?.count ?? 0} {t.aiQuestions}</p>
              </div>
              <div className="flex gap-2">
                <button disabled={busy === q.id} onClick={() => edit(q)} className="btn btn-line btn-small">{t.edit}</button>
                <button disabled={busy === q.id} onClick={() => remove(q)} className="btn btn-small bg-bad-wash text-bad enabled:hover:bg-bad enabled:hover:text-white">{t.delete}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ReportRow = {
  id: string; quiz_id: string; reason: ReportReason; note: string | null;
  quiz_questions: { position: number; question: string } | null; quizzes: { title: string; course_code: string } | null;
};

/** Questions that students said have a mistake. */
function Reports({ t, version, busy, onEdit }: { t: Dict; version: number; busy: string | null; onEdit: (quizId: string) => void }) {
  const [rows, setRows] = useState<ReportRow[]>([]);

  useEffect(() => {
    let active = true;
    supabase.from("question_reports").select("id,quiz_id,reason,note,quiz_questions(position,question),quizzes(title,course_code)")
      .is("resolved_at", null).order("created_at")
      .then(({ data }) => { if (active) setRows((data as unknown as ReportRow[] | null) ?? []); });
    return () => { active = false; };
  }, [version]);

  async function resolve(id: string) {
    const { error } = await supabase.from("question_reports").update({ resolved_at: new Date().toISOString() }).eq("id", id);
    if (!error) setRows((r) => r.filter((x) => x.id !== id));
  }

  return (
    <div className="mb-12">
      <h2 className="text-xl">{t.reports}{rows.length > 0 && ` (${rows.length})`}</h2>
      {rows.length === 0 ? <p className="mt-3 text-soft">{t.noReports}</p> : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-medium text-bad">{t.reportReasons[r.reason]}</p>
                {r.quiz_questions && <p className="[overflow-wrap:anywhere]">{t.question} {r.quiz_questions.position + 1}: <bdi>{r.quiz_questions.question}</bdi></p>}
                {r.note && <p className="mt-1 text-soft [overflow-wrap:anywhere]"><bdi>{r.note}</bdi></p>}
                {r.quizzes && <p className="text-sm text-soft"><bdi lang="en">{r.quizzes.course_code}</bdi>, <bdi>{r.quizzes.title}</bdi></p>}
              </div>
              <div className="flex gap-2">
                <button disabled={busy === r.quiz_id} onClick={() => onEdit(r.quiz_id)} className="btn btn-line btn-small">{t.editQuiz}</button>
                <button onClick={() => resolve(r.id)} className="btn btn-small bg-good text-white hover:bg-ink">{t.reportDone}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
