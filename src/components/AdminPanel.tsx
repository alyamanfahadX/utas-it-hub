"use client";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { BadFileError, Field, newPath, ResourceFields, readFields, savedAnyway, uploadFile, type CourseOption } from "@/components/ContributeForm";
import QuizBuilder, { type EditableQuiz } from "@/components/QuizBuilder";
import { FileBadge } from "@/components/FileBadge";
import LoadFailed from "@/components/LoadFailed";
import ManageFiles from "@/components/ManageFiles";
import UsageStats from "@/components/UsageStats";
import { bucketOf, fileUrl, supabase, type AnsweredQuestion, type ReportReason, type Resource } from "@/lib/supabase";
import type { Dict, Locale } from "@/lib/i18n";

export default function AdminPanel({ t, lang, courses }: { t: Dict; lang: Locale; courses: CourseOption[] }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p className="text-soft">{t.loading}</p>;
  if (!session) return <Login t={t} />;
  return <Dashboard key={session.user.id} session={session} t={t} lang={lang} courses={courses} />;
}

function Dashboard({ session, t, lang, courses }: { session: Session; t: Dict; lang: Locale; courses: CourseOption[] }) {
  const [isTeam, setIsTeam] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<EditableQuiz | null>(null);
  const [quizVersion, setQuizVersion] = useState(0);
  const [tab, setTab] = useState<"pending" | "stats" | "upload" | "files" | "quizzes" | "builder">("pending");
  useEffect(() => {
    let active = true;
    supabase.rpc("is_team_member").then(({ data }) => { if (active) setIsTeam(Boolean(data)); });
    return () => { active = false; };
  }, [session]);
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

type PendingResource = Pick<Resource, "id" | "course_code" | "kind" | "title" | "file_path" | "submitted_by_name"> & { submitted_by_email: string | null };
const isPrivate = (path: string) => bucketOf(path) === "submissions";

/** The queue, each file with a link to open it. Files waiting for review are private, so their links work for eight hours only. */
async function pendingResources() {
  const { data, error } = await supabase.rpc("pending_resources");
  if (error) return null;
  const rows = data as PendingResource[];
  const paths = rows.map((r) => r.file_path).filter(isPrivate);
  const signed = paths.length ? await supabase.storage.from("submissions").createSignedUrls(paths, 8 * 60 * 60) : { data: [] };
  if (!signed.data) return null;
  const links = new Map(signed.data.map((x) => [x.path, x.signedUrl]));
  return rows.map((r) => ({ ...r, url: isPrivate(r.file_path) ? links.get(r.file_path) ?? null : fileUrl(r.file_path) }));
}

/** Save a decision. False when it was not saved, and then the file is still waiting. */
async function decide(r: PendingResource, status: "approved" | "rejected", userId: string) {
  let file_path = r.file_path;
  // The public copy comes first, so a published row never points at a missing file.
  if (status === "approved" && isPrivate(r.file_path)) {
    file_path = newPath(`files/${r.course_code}`, r.file_path);
    const { error } = await supabase.storage.from("submissions").copy(r.file_path, file_path, { destinationBucket: "resources" });
    if (error) return false;
  }
  const { error, status: code } = await supabase.from("resources")
    .update({ status, file_path, reviewed_by: userId, reviewed_at: new Date().toISOString() })
    .eq("id", r.id).eq("status", "pending").select("id").single();
  if (error && !(file_path !== r.file_path && await savedAnyway(file_path, code))) return false;
  // If this doesn't go through, the queue clears it another day (leftover_submissions).
  if (status === "rejected" || file_path !== r.file_path) await supabase.storage.from(bucketOf(r.file_path)).remove([r.file_path]);
  return true;
}

function PendingQueue({ t, userId }: { t: Dict; userId: string }) {
  const [items, setItems] = useState<Awaited<ReturnType<typeof pendingResources>>>(null);
  const [failed, setFailed] = useState(false); // the list could not be loaded
  const [undecided, setUndecided] = useState<string | null>(null); // the file whose decision was not saved
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);
  useEffect(() => {
    let active = true;
    pendingResources().then((rows) => {
      if (!active) return;
      setFailed(!rows);
      if (rows) setItems(rows);
    });
    return () => { active = false; };
  }, [version]);
  useEffect(() => {
    supabase.rpc("leftover_submissions").then(({ data }) => { if (data?.length) void supabase.storage.from("submissions").remove(data); });
  }, []);

  async function review(r: PendingResource, status: "approved" | "rejected") {
    setBusy(true);
    setUndecided(null);
    if (await decide(r, status, userId)) setItems((rows) => rows && rows.filter((row) => row.id !== r.id));
    else setUndecided(r.id);
    setBusy(false);
    load();
  }

  return (
    <section>
      <h2 className="text-xl">{t.pending}{items && items.length > 0 && ` (${items.length})`}</h2>
      {failed && <LoadFailed t={t} onRetry={load} className="mt-3" />}
      {!failed && !items?.length && <p className="mt-3 text-soft">{items ? t.noPending : t.loading}</p>}
      <ul className={items?.length ? "mt-4 divide-y divide-line border-y border-line" : ""}>
        {items?.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
              <FileBadge path={r.file_path} />
              <div className="min-w-0">
                <p className="font-medium leading-snug [overflow-wrap:anywhere]"><bdi>{r.title}</bdi></p>
                <p className="text-sm text-soft">{t.kindLabels[r.kind]} {t.inCourse} <bdi lang="en">{r.course_code}</bdi></p>
                {(r.submitted_by_name || r.submitted_by_email) && <p className="text-sm text-soft">{t.from}: <bdi>{[r.submitted_by_name, r.submitted_by_email].filter(Boolean).join(" ")}</bdi></p>}
                {undecided === r.id && <p role="alert" className="text-sm font-medium text-bad">{t.reviewFailed}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="btn btn-line btn-small">{t.view}</a>}
              <button disabled={busy} onClick={() => review(r, "approved")} className="btn btn-small bg-good text-white hover:bg-good/85">{t.approve}</button>
              <button disabled={busy} onClick={() => review(r, "rejected")} className="btn btn-small bg-bad-wash text-bad hover:bg-bad hover:text-white">{t.reject}</button>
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
      const file_path = await uploadFile(newPath(`files/${row.course_code}`, file.name), file);
      const { error, status } = await supabase.from("resources").insert({
        id: crypto.randomUUID(), ...row, file_path, status: "approved", uploaded_by: userId, submitted_by_name: name.trim() || null,
        reviewed_by: userId, reviewed_at: new Date().toISOString(),
      });
      if (error && !(await savedAnyway(file_path, status))) throw error;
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


type QuizRow = { id: string; course_code: string; title: string; description: string | null; created_at: string; quiz_questions: { id: string }[] };

function ManageQuizzes({ t, version, onEdit }: { t: Dict; version: number; onEdit: (q: EditableQuiz) => void }) {
  const [rows, setRows] = useState<QuizRow[] | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [localVersion, setLocalVersion] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.from("quizzes").select("id,course_code,title,description,created_at,quiz_questions(id)")
      .eq("status", "approved").order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setFailed(Boolean(error));
        if (!error) setRows(data as QuizRow[]);
      });
    return () => { active = false; };
  }, [version, localVersion]);

  async function edit(q: QuizRow) {
    setBusy(q.id);
    setFailed(false);
    const { data, error, count } = await supabase.rpc("quiz_answers", { p_quiz: q.id }, { count: "exact" });
    setBusy(null);
    // Saving replaces the question list, so never open a partial response for editing.
    if (error || !data.length || data.length !== count) { setFailed(true); return; }
    const questions = (data as AnsweredQuestion[]).map((x) => {
      const options = [...x.options];
      while (options.length < 4) options.push("");
      return { id: x.id, question: x.question, options, correct: x.correct_index, explanation: x.explanation ?? "" };
    });
    onEdit({ id: q.id, course_code: q.course_code, title: q.title, description: q.description, questions });
  }

  async function remove(q: QuizRow) {
    if (!window.confirm(t.confirmDeleteQuiz.replace("{title}", q.title))) return;
    setBusy(q.id);
    setFailed(false);
    const { error } = await supabase.from("quizzes").delete().eq("id", q.id).select("id").single();
    setBusy(null);
    if (error) { setFailed(true); return; }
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
      {failed && <p role="alert" className="mt-4 text-bad">{t.error}</p>}
      {rows === null ? !failed && <p className="mt-4 text-soft">{t.loading}</p> : shown.length === 0 ? (
        <p className="mt-4 text-soft">{t.noQuizzes}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {shown.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium leading-snug [overflow-wrap:anywhere]"><bdi>{q.title}</bdi></p>
                <p className="text-sm text-soft"><bdi lang="en">{q.course_code}</bdi>, {q.quiz_questions.length} {t.aiQuestions}</p>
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
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [failed, setFailed] = useState(false); // the list could not be loaded
  const [unsaved, setUnsaved] = useState<string | null>(null); // the report that could not be marked as resolved
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    supabase.from("question_reports").select("id,quiz_id,reason,note,quiz_questions(position,question),quizzes(title,course_code)")
      .is("resolved_at", null).order("created_at")
      .then(({ data, error }) => {
        if (!active) return;
        setFailed(Boolean(error));
        if (!error) setRows(data as unknown as ReportRow[]);
      });
    return () => { active = false; };
  }, [version, retry]);

  async function resolve(id: string) {
    setUnsaved(null);
    const { error } = await supabase.from("question_reports").update({ resolved_at: new Date().toISOString() }).eq("id", id).select("id").single();
    if (error) setUnsaved(id);
    else setRows((r) => r && r.filter((x) => x.id !== id));
  }

  return (
    <div className="mb-12">
      <h2 className="text-xl">{t.reports}{rows && rows.length > 0 && ` (${rows.length})`}</h2>
      {failed && <LoadFailed t={t} onRetry={() => setRetry((n) => n + 1)} className="mt-3" />}
      {!rows?.length ? !failed && <p className="mt-3 text-soft">{rows ? t.noReports : t.loading}</p> : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-medium text-bad">{t.reportReasons[r.reason]}</p>
                {r.quiz_questions && <p className="[overflow-wrap:anywhere]">{t.question} {r.quiz_questions.position + 1}: <bdi>{r.quiz_questions.question}</bdi></p>}
                {r.note && <p className="mt-1 text-soft [overflow-wrap:anywhere]"><bdi>{r.note}</bdi></p>}
                {r.quizzes && <p className="text-sm text-soft"><bdi lang="en">{r.quizzes.course_code}</bdi>, <bdi>{r.quizzes.title}</bdi></p>}
                {unsaved === r.id && <p role="alert" className="text-sm font-medium text-bad">{t.reportNotSaved}</p>}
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
