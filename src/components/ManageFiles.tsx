"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Field, isGoodFile, newPath, savedAnyway, TitleInput, uploadFile, type CourseOption } from "@/components/ContributeForm";
import { FileBadge } from "@/components/FileBadge";
import { ArrowDownIcon, ArrowUpIcon } from "@/components/icons";
import LoadFailed from "@/components/LoadFailed";
import { formatDate, formatSize, uploadedBy } from "@/lib/format";
import type { Dict, Locale } from "@/lib/i18n";
import { acceptAttr, acceptedTypes, extOf, fileUrl, kinds, supabase, type Resource, type ResourceKind } from "@/lib/supabase";

type Section = { code: string; label: string; kind: ResourceKind; files: Resource[] };

/** Published files, grouped the way students see them: course, then slides / summaries / questions. */
export default function ManageFiles({ t, lang, courses }: { t: Dict; lang: Locale; courses: CourseOption[] }) {
  const [rows, setRows] = useState<Resource[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState(0);
  const names = useMemo(() => new Map(courses.map((c) => [c.code, c.label])), [courses]);

  useEffect(() => {
    let active = true;
    supabase.from("resources").select("id,course_code,kind,title,description,file_path,file_size,file_name,mime_type,status,submitted_by_name,created_at,position").eq("status", "approved")
      .order("course_code").order("position", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setFailed(Boolean(error));
        if (!error) setRows(data as Resource[]);
      });
    return () => { active = false; };
  }, [version]);

  const sections = useMemo(() => {
    const out: Section[] = [];
    for (const r of rows ?? []) {
      let s = out.find((x) => x.code === r.course_code && x.kind === r.kind);
      if (!s) out.push(s = { code: r.course_code, label: names.get(r.course_code) ?? "", kind: r.kind, files: [] });
      s.files.push(r);
    }
    out.sort((a, b) => a.code.localeCompare(b.code) || kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
    // A search keeps whole courses together, so the arrows always move a file among all its neighbours.
    const f = filter.trim().toLowerCase();
    if (!f) return out;
    const hit = new Set(out.filter((s) => s.code.toLowerCase().includes(f) || s.label.toLowerCase().includes(f)
      || s.files.some((x) => x.title.toLowerCase().includes(f))).map((s) => s.code));
    return out.filter((s) => hit.has(s.code));
  }, [rows, names, filter]);

  // Orders are saved one after another, and only the last one asked for in each section, so quick presses can't overtake each other.
  const saving = useRef<Promise<void>>(Promise.resolve());
  const wanted = useRef(new Map<string, string[]>());

  function move(section: Section, index: number, step: -1 | 1) {
    const order = [...section.files];
    [order[index], order[index + step]] = [order[index + step], order[index]];
    const pos = new Map(order.map((x, i) => [x.id, i + 1]));
    setRows((r) => r && sortRows(r.map((x) => pos.has(x.id) ? { ...x, position: pos.get(x.id)! } : x)));
    setNotice(null);
    const key = `${section.code} ${section.kind}`, ids = order.map((x) => x.id);
    wanted.current.set(key, ids);
    saving.current = saving.current.then(async () => {
      if (wanted.current.get(key) !== ids) return;
      const { error } = await supabase.rpc("reorder_resources", { p_ids: ids });
      // Go back to the order students see, unless a newer one is about to be saved.
      if (error && wanted.current.get(key) === ids) { setNotice({ ok: false, text: t.orderFailed }); setVersion((v) => v + 1); }
    });
  }

  async function remove(r: Resource) {
    if (!window.confirm(t.confirmDeleteFile.replace("{title}", r.title))) return;
    setBusy(r.id);
    setNotice(null);
    const { error } = await supabase.from("resources").delete().eq("id", r.id).eq("file_path", r.file_path).select("id").single();
    if (error) setNotice({ ok: false, text: t.error });
    else {
      await supabase.storage.from("resources").remove([r.file_path]);
      setRows((rs) => rs && rs.filter((x) => x.id !== r.id));
    }
    setBusy(null);
  }

  let lastCode = "";
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{t.manageFiles}{rows && rows.length > 0 && ` (${rows.length})`}</h2>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t.filterFiles} aria-label={t.filterFiles} dir="auto" className="field sm:w-72" />
      </div>
      <p className="mt-2 max-w-2xl text-soft">{t.manageFilesHint}</p>
      {notice && <p role={notice.ok ? "status" : "alert"} className={`mt-4 rounded-lg px-4 py-3 font-medium ${notice.ok ? "bg-good-wash text-good" : "bg-bad-wash text-bad"}`}>{notice.text}</p>}
      {failed && <LoadFailed t={t} onRetry={() => setVersion((v) => v + 1)} className="mt-4" />}
      {rows === null ? !failed && <p className="mt-4 text-soft">{t.loading}</p> : sections.length === 0 ? <p className="mt-4 text-soft">{rows.length ? t.noResults : t.noFiles}</p> : (
        <div className="mt-6 space-y-8">
          {sections.map((s) => {
            const first = s.code !== lastCode;
            lastCode = s.code;
            return (
              <div key={`${s.code}-${s.kind}`}>
                {first && <h3 className="mb-3 text-lg"><bdi lang="en">{s.code}</bdi> <bdi lang="en" className="font-normal text-soft">{s.label}</bdi></h3>}
                <p className="mb-2 text-sm font-medium text-soft">{t.kindLabels[s.kind]}</p>
                <ul className="divide-y divide-line border-y border-line">
                  {s.files.map((r, i) => (
                    <li key={r.id} className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                        <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
                          <div className="flex shrink-0 flex-col gap-1">
                            <button type="button" disabled={i === 0} onClick={() => move(s, i, -1)} aria-label={`${t.moveUp}: ${r.title}`} title={t.moveUp}
                              className="btn btn-line h-9 min-h-9 w-9 px-0"><ArrowUpIcon className="h-4 w-4" /></button>
                            <button type="button" disabled={i === s.files.length - 1} onClick={() => move(s, i, 1)} aria-label={`${t.moveDown}: ${r.title}`} title={t.moveDown}
                              className="btn btn-line h-9 min-h-9 w-9 px-0"><ArrowDownIcon className="h-4 w-4" /></button>
                          </div>
                          <FileBadge path={r.file_path} />
                          <div className="min-w-0">
                            <p className="font-medium leading-snug [overflow-wrap:anywhere]"><bdi>{r.title}</bdi></p>
                            <p className="text-sm text-soft [overflow-wrap:anywhere]">{[r.file_name && <bdi key="n" dir="ltr">{r.file_name}</bdi>, formatSize(r.file_size, lang), formatDate(r.created_at, lang), uploadedBy(r.submitted_by_name, t)].filter(Boolean).map((x, k) => <span key={k}>{k > 0 && t.listJoin}{x}</span>)}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a href={fileUrl(r.file_path)} target="_blank" rel="noreferrer" className="btn btn-line btn-small">{t.view}</a>
                          <button type="button" disabled={busy === r.id} aria-expanded={editing === r.id} onClick={() => setEditing(editing === r.id ? null : r.id)} className="btn btn-line btn-small">{t.edit}</button>
                          <button type="button" disabled={busy === r.id} onClick={() => remove(r)} className="btn btn-small bg-bad-wash text-bad enabled:hover:bg-bad enabled:hover:text-white">{t.delete}</button>
                        </div>
                      </div>
                      {editing === r.id && (
                        <EditFile t={t} courses={courses} file={r} onCancel={() => setEditing(null)}
                          onSaved={() => { setEditing(null); setNotice({ ok: true, text: t.fileSaved }); setVersion((v) => v + 1); }} />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function sortRows(rows: Resource[]) {
  const p = (x: Resource) => x.position ?? -Infinity;
  return [...rows].sort((a, b) => a.course_code.localeCompare(b.course_code) || p(a) - p(b) || b.created_at.localeCompare(a.created_at));
}

function EditFile({ t, courses, file, onCancel, onSaved }: { t: Dict; courses: CourseOption[]; file: Resource; onCancel: () => void; onSaved: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "error" | "badFile">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const course_code = String(f.get("course"));
    const kind = String(f.get("kind")) as ResourceKind;
    const upload = f.get("file") as File | null;
    if (upload?.name && !isGoodFile(upload)) { setState("badFile"); return; }
    setState("sending");
    try {
      const patch: Partial<Resource> = {
        course_code, kind,
        title: String(f.get("title")).trim(),
        description: String(f.get("description") ?? "").trim() || null,
        submitted_by_name: String(f.get("name") ?? "").trim() || null,
      };
      // A file moved to another section goes to the top of it, like a new upload.
      if (course_code !== file.course_code || kind !== file.kind) patch.position = null;
      if (upload?.name) {
        patch.file_path = await uploadFile(newPath(`files/${course_code}`, upload.name), upload);
        patch.file_size = upload.size;
        patch.mime_type = acceptedTypes[extOf(upload.name)];
        patch.file_name = upload.name.slice(0, 200);
      }
      const { error, status } = await supabase.from("resources").update(patch).eq("id", file.id).eq("file_path", file.file_path).select("id").single();
      if (error && !(patch.file_path && await savedAnyway(patch.file_path, status))) throw error;
      if (patch.file_path) await supabase.storage.from("resources").remove([file.file_path]);
      onSaved();
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} aria-label={t.editFile} className="mt-4 space-y-5 rounded-xl bg-wash p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.course}>
          <select name="course" required defaultValue={file.course_code} className="field field-select">
            {courses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.label}</option>)}
          </select>
        </Field>
        <Field label={t.kind}>
          <select name="kind" required defaultValue={file.kind} className="field field-select">
            {kinds.map((k) => <option key={k} value={k}>{t.kindLabels[k]}</option>)}
          </select>
        </Field>
      </div>
      <Field label={t.title}><TitleInput t={t} defaultValue={file.title} /></Field>
      <Field label={t.description}><textarea name="description" maxLength={1000} rows={2} defaultValue={file.description ?? ""} dir="auto" className="field" /></Field>
      <Field label={t.uploaderName}><input name="name" maxLength={100} defaultValue={file.submitted_by_name ?? ""} dir="auto" className="field" /></Field>
      <Field label={t.replaceFile}>
        <input name="file" type="file" accept={acceptAttr} aria-describedby={`replace-${file.id}`} className="field py-2.5 file:me-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-white" />
        <span id={`replace-${file.id}`} className="mt-1 block text-sm text-soft">{t.replaceFileHint}</span>
      </Field>
      {(state === "error" || state === "badFile") && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{state === "badFile" ? t.badFile : t.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={state === "sending"} className="btn btn-solid min-w-40">{state === "sending" ? t.sending : t.saveChanges}</button>
        <button type="button" onClick={onCancel} className="btn btn-line">{t.cancel}</button>
      </div>
    </form>
  );
}
