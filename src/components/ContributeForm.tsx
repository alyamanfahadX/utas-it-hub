"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileBadge } from "@/components/FileBadge";
import { UploadIcon } from "@/components/icons";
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
  return <label className="block"><span className="mb-1.5 block font-medium">{label}</span>{children}</label>;
}

/** The browser's own file input, stretched invisibly over a box we can word in the page's language. */
function FileField({ t }: { t: Dict }) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  useEffect(() => {
    const form = input.current?.form;
    const clear = () => setName("");
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);
  return (
    <div>
      <span className="mb-1.5 block font-medium" id="file-label">{t.file}</span>
      <div className={`relative flex min-h-28 items-center gap-4 rounded-lg border-[1.5px] px-5 py-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${name ? "border-ink bg-white" : "border-dashed border-[#8d93b0] bg-wash hover:border-ink"}`}>
        {name ? <FileBadge path={name} /> : <UploadIcon className="h-8 w-8 shrink-0" strokeWidth={1.75} />}
        <span className="min-w-0">
          <span className="block font-medium [overflow-wrap:anywhere]">{name ? <bdi>{name}</bdi> : t.pickFile}</span>
          <span id="file-hint" className="block text-sm text-soft">{name ? t.changeFile : t.fileTypes}</span>
        </span>
        <input ref={input} name="file" type="file" accept={acceptAttr} required title="" aria-labelledby="file-label" aria-describedby="file-hint"
          onChange={(e) => setName(e.target.files?.[0]?.name ?? "")} className="absolute inset-0 cursor-pointer opacity-0 file:cursor-pointer" />
      </div>
    </div>
  );
}

export function ResourceFields({ t, courses, defaultCourse }: { t: Dict; courses: CourseOption[]; defaultCourse?: string }) {
  return (
    <>
      <Field label={t.course}>
        <select name="course" required defaultValue={defaultCourse ?? ""} className="field field-select">
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.label}</option>)}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 font-medium">{t.kind}</legend>
        <div className="flex w-fit flex-wrap gap-1 rounded-xl bg-wash p-1">
          {kinds.map((k, i) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="peer sr-only" />
              <span className="flex min-h-11 items-center rounded-lg px-5 font-medium text-soft transition-colors hover:text-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue">{t.kindLabels[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t.title}><input name="title" required minLength={2} maxLength={200} dir="auto" className="field" /></Field>
      <FileField t={t} />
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
      <div role="status" className="self-start rounded-xl bg-good-wash p-7 sm:p-10">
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
      {(state === "error" || state === "badFile") && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{state === "badFile" ? t.badFile : t.error}</p>}
      <button disabled={state === "sending"} className="btn btn-solid min-h-13 w-full text-lg sm:w-auto sm:min-w-56">{state === "sending" ? t.sending : t.submit}</button>
    </form>
  );
}
