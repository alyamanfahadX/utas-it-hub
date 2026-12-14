"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { acceptAttr, acceptedTypes, extOf, kinds, MAX_FILE_BYTES, supabase, type ResourceKind } from "@/lib/supabase";
import type { Dict } from "@/lib/i18n";

export type CourseOption = { code: string; label: string };

export async function uploadFile(folder: string, file: File) {
  const ext = extOf(file.name);
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("resources")
    .upload(path, file, { contentType: acceptedTypes[ext] });
  if (error) throw error;
  return path;
}

export function ResourceFields({ t, courses, defaultCourse }: { t: Dict; courses: CourseOption[]; defaultCourse?: string }) {
  const input = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-slate-100";
  return (
    <>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.course}</span>
        <select name="course" required defaultValue={defaultCourse ?? ""} className={input}>
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.kind}</span>
        <select name="kind" required className={input}>
          {kinds.map((k) => <option key={k} value={k}>{t.kindLabels[k]}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.title}</span>
        <input name="title" required minLength={2} maxLength={200} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.description}</span>
        <textarea name="description" maxLength={1000} rows={2} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.pdfFile}</span>
        <input name="file" type="file" accept={acceptAttr} required className={`${input} file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:font-semibold file:text-brand-700 hover:file:bg-brand-100`} />
      </label>
    </>
  );
}

export function readFields(form: FormData) {
  const file = form.get("file") as File;
  if (!acceptedTypes[extOf(file.name)] || file.size > MAX_FILE_BYTES) throw new Error("bad file");
  return {
    file,
    row: {
      course_code: String(form.get("course")),
      kind: String(form.get("kind")) as ResourceKind,
      title: String(form.get("title")).trim(),
      description: String(form.get("description") ?? "").trim() || null,
      file_size: file.size,
      mime_type: acceptedTypes[extOf(file.name)],
      file_name: file.name.slice(0, 200),
    },
  };
}

export default function ContributeForm({ t, courses }: { t: Dict; courses: CourseOption[] }) {
  const params = useSearchParams();
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    try {
      const form = new FormData(e.currentTarget);
      const { file, row } = readFields(form);
      const file_path = await uploadFile("incoming", file);
      const { error } = await supabase.from("resources").insert({
        ...row,
        file_path,
        status: "pending",
        submitted_by_name: String(form.get("name") ?? "").trim() || null,
        submitted_by_email: String(form.get("email") ?? "").trim() || null,
      });
      if (error) throw error;
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done") return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center font-medium text-emerald-800">{t.thanks}</p>;
  const input = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-slate-100";
  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-6 sm:p-8">
      <ResourceFields t={t} courses={courses} defaultCourse={params.get("course") ?? undefined} />
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.yourName}</span>
        <input name="name" maxLength={100} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">{t.yourEmail}</span>
        <input name="email" type="email" maxLength={200} className={input} />
      </label>
      {state === "error" && <p className="text-red-700">{t.error}</p>}
      <button disabled={state === "sending"} className="w-full rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
        {state === "sending" ? t.sending : t.submit}
      </button>
    </form>
  );
}
