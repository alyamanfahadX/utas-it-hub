"use client";
import Link from "next/link";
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

/** Label, control and an optional note, stacked. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block font-semibold">{label}</span>{children}</label>;
}

export function ResourceFields({ t, courses, defaultCourse }: { t: Dict; courses: CourseOption[]; defaultCourse?: string }) {
  return (
    <>
      <Field label={t.course}>
        <select name="course" required defaultValue={defaultCourse ?? ""} className="field">
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.label}</option>)}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 font-semibold">{t.kind}</legend>
        <div className="flex flex-wrap gap-1.5">
          {kinds.map((k, i) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="peer sr-only" />
              <span className="flex min-h-12 items-center rounded-lg border-[1.5px] border-ink/25 px-5 font-semibold transition-colors hover:border-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{t.kindLabels[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t.title}><input name="title" required minLength={2} maxLength={200} dir="auto" className="field" /></Field>
      <Field label={t.pdfFile}>
        <input name="file" type="file" accept={acceptAttr} required
          className="field h-auto py-2.5 file:me-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-wash file:px-4 file:py-1.5 file:font-semibold file:text-ink hover:file:bg-line" />
      </Field>
      <Field label={t.description}><textarea name="description" maxLength={1000} rows={2} dir="auto" className="field" /></Field>
    </>
  );
}

export class BadFileError extends Error {}

export function readFields(form: FormData) {
  const file = form.get("file") as File;
  if (!acceptedTypes[extOf(file.name)] || file.size > MAX_FILE_BYTES) throw new BadFileError();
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

export default function ContributeForm({ t, courses, lang }: { t: Dict; courses: CourseOption[]; lang: string }) {
  const params = useSearchParams();
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "badFile">("idle");
  const [sentCourse, setSentCourse] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    try {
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
      setSentCourse(row.course_code);
      setState("done");
    } catch (err) {
      setState(err instanceof BadFileError ? "badFile" : "error");
    }
  }

  if (state === "done") {
    return (
      <div role="status" className="self-start rounded-md bg-good-wash p-7 sm:p-10">
        <h2 className="text-xl text-good">{t.sentTitle}</h2>
        <p className="mt-2">{t.thanks}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" onClick={() => setState("idle")} className="btn btn-solid">{t.sendAnother}</button>
          <Link href={`/${lang}/course/${sentCourse}`} className="btn btn-line">{t.backToCourse}</Link>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <ResourceFields t={t} courses={courses} defaultCourse={params.get("course") ?? undefined} />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label={t.yourName}><input name="name" maxLength={100} autoComplete="name" dir="auto" className="field" /></Field>
        <Field label={t.yourEmail}><input name="email" type="email" maxLength={200} autoComplete="email" dir="ltr" className="field" /></Field>
      </div>
      {(state === "error" || state === "badFile") && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-semibold text-bad">{state === "badFile" ? t.badFile : t.error}</p>}
      <button disabled={state === "sending"} className="btn btn-solid min-h-13 w-full text-lg sm:w-auto sm:min-w-56">{state === "sending" ? t.sending : t.submit}</button>
    </form>
  );
}
