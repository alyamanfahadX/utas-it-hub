"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import DoneBook from "@/components/DoneBook";
import { FileBadge } from "@/components/FileBadge";
import { UploadIcon } from "@/components/icons";
import { acceptAttr, acceptedTypes, bucketOf, extOf, kinds, MAX_FILE_BYTES, supabase, type ResourceKind } from "@/lib/supabase";
import type { Dict } from "@/lib/i18n";

export type CourseOption = { code: string; label: string };

export const newPath = (folder: string, name: string) => `${folder}/${crypto.randomUUID()}.${extOf(name)}`;

export async function uploadFile(path: string, file: File) {
  const { error } = await supabase.storage
    .from(bucketOf(path))
    .upload(path, file, { contentType: acceptedTypes[extOf(file.name)] });
  if (error) throw error;
  return path;
}

/**
 * After saving a row for an uploaded file gave an error: true when it was saved all the same. A browser may send a request
 * twice when a connection drops, and then the second one is refused. If the database clearly refused the row, the file is taken back.
 */
export async function savedAnyway(path: string, status: number) {
  const { data, error } = await supabase.from("resources").select("id").eq("file_path", path);
  if (data?.length) return true;
  if (!error && status >= 400 && status < 500) await supabase.storage.from(bucketOf(path)).remove([path]);
  return false;
}

/** Label, control and an optional note, stacked. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block font-medium">{label}</span>{children}</label>;
}

// Titles are trimmed before saving. Check the database minimum before uploading a file.
export function TitleInput({ t, ...props }: { t: Dict } & Pick<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange">) {
  return <input {...props} name="title" required pattern=".*\S.*\S.*" title={t.titleHint} maxLength={200} dir="auto" className="field" />;
}

/** The browser's own file input, stretched invisibly over a box we can word in the page's language. */
function FileField({ t }: { t: Dict }) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [bad, setBad] = useState(false);
  const [over, setOver] = useState(false); // a file is being held above the box
  useEffect(() => {
    const form = input.current?.form;
    const clear = () => { setName(""); setBad(false); };
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);
  const choose = (file?: File) => { setName(file?.name ?? ""); setBad(Boolean(file && !isGoodFile(file))); };
  const look = over ? "border-ink bg-ribbon" : bad ? "border-bad bg-bad-wash" : name ? "border-ink bg-white" : "border-dashed border-edge bg-wash hover:border-ink";
  return (
    <div>
      <span className="mb-1.5 block font-medium" id="file-label">{t.file}</span>
      <div className={`relative flex min-h-36 items-center gap-5 rounded-xl border-2 px-5 py-5 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue sm:px-7 ${look}`}>
        {name && !over ? <span key={name} className="arrive flex"><FileBadge path={name} /></span> : <UploadIcon className={`h-10 w-10 shrink-0 transition-transform duration-(--change) ease-out ${over ? "translate-y-1" : ""}`} strokeWidth={1.6} />}
        <span className="min-w-0">
          <span className="block text-lg font-bold leading-snug [overflow-wrap:anywhere]">{over ? t.dropFile : name ? <bdi>{name}</bdi> : t.pickFile}</span>
          <span id="file-hint" className={`mt-1 block text-sm ${over ? "text-ink" : bad ? "text-bad" : "text-soft"}`}>{bad && !over ? t.badFile : name && !over ? t.changeFile : t.fileTypes}</span>
        </span>
        <input ref={input} name="file" type="file" accept={acceptAttr} required title="" aria-labelledby="file-label" aria-describedby="file-hint" aria-invalid={bad}
          onDragEnter={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}
          onChange={(e) => choose(e.target.files?.[0])} className="absolute inset-0 cursor-pointer opacity-0 file:cursor-pointer" />
      </div>
    </div>
  );
}

export function ResourceFields({ t, courses, defaultCourse, defaultKind = kinds[0] }: { t: Dict; courses: CourseOption[]; defaultCourse?: string; defaultKind?: ResourceKind }) {
  return (
    <>
      <Field label={t.course}>
        <select name="course" required defaultValue={defaultCourse ?? ""} dir="ltr" className="field field-select rtl:pl-11 rtl:pr-3.5 rtl:text-right">
          <option value="" disabled>{t.chooseCourse}</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.label}</option>)}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 font-medium">{t.kind}</legend>
        <div className="choices w-fit">
          {kinds.map((k) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={k === defaultKind} className="peer sr-only" />
              <span className="choice sm:px-6">{t.kindLabels[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t.title}><TitleInput t={t} /></Field>
      <FileField t={t} />
      <Field label={t.description}><textarea name="description" maxLength={1000} rows={2} dir="auto" className="field" /></Field>
    </>
  );
}

export class BadFileError extends Error {}
export const isGoodFile = (file: File) => file.size > 0 && file.size <= MAX_FILE_BYTES && Object.hasOwn(acceptedTypes, extOf(file.name));

export function readFields(form: FormData) {
  const file = form.get("file") as File;
  if (!isGoodFile(file)) throw new BadFileError();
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
  const code = params.get("course")?.toUpperCase();
  const course = courses.find((c) => c.code === code)?.code;
  const kind = kinds.find((k) => k === params.get("kind"));
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "badFile" | "queueFull">("idle");
  const [sentCourse, setSentCourse] = useState("");
  // Next.js keeps a page you leave, only hidden. After a file is sent, coming back means sending another.
  useLayoutEffect(() => () => setState((s) => (s === "done" ? "idle" : s)), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    try {
      const { file, row } = readFields(form);
      // The file is announced first, and the answer is the one place it may be uploaded to.
      const { data: path, error } = await supabase.rpc("submit_resource", {
        p_course: row.course_code, p_kind: row.kind, p_title: row.title, p_description: row.description, p_ext: extOf(file.name),
        p_file_name: row.file_name, p_file_size: row.file_size, p_mime: row.mime_type,
        p_name: String(form.get("name") ?? "").trim() || null, p_email: String(form.get("email") ?? "").trim() || null,
      });
      if (error?.code === "54000") { setState("queueFull"); return; }
      if (error) throw error;
      await uploadFile(path, file);
      setSentCourse(row.course_code);
      setState("done");
    } catch (err) {
      setState(err instanceof BadFileError ? "badFile" : "error");
    }
  }

  if (state === "done") {
    return (
      <div className="pb-14">
        <DoneBook>
          <div role="status">
            <h2 className="text-2xl">{t.sentTitle}</h2>
            <p className="mt-2 max-w-[40ch] text-haze">{t.thanks}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2 pe-16 sm:pe-24">
            <button type="button" onClick={() => setState("idle")} className="btn bg-white text-ink hover:bg-haze">{t.sendAnother}</button>
            <Link href={`/${lang}/course/${sentCourse}`} className="btn btn-desk">{t.backToCourse}</Link>
          </div>
        </DoneBook>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-7">
      <ResourceFields key={`${course}-${kind}`} t={t} courses={courses} defaultCourse={course} defaultKind={kind} />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label={t.yourName}><input name="name" maxLength={100} autoComplete="name" dir="auto" className="field" /></Field>
        <Field label={t.yourEmail}><input name="email" type="email" maxLength={200} autoComplete="email" dir="ltr" className="field" /></Field>
      </div>
      {(state === "error" || state === "badFile" || state === "queueFull") && <p role="alert" className="rounded-lg bg-bad-wash px-4 py-3 font-medium text-bad">{state === "error" ? t.error : t[state]}</p>}
      <button disabled={state === "sending"} className={`btn btn-solid min-h-14 w-full text-lg sm:w-auto sm:min-w-60 ${state === "sending" ? "working disabled:opacity-100" : ""}`}>{state === "sending" ? t.sending : t.submit}</button>
    </form>
  );
}
