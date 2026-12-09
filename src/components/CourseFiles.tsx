import Link from "next/link";
import { connection } from "next/server";
import { fileUrl, kinds, supabase, type Resource } from "@/lib/supabase";
import type { Dict, Locale } from "@/lib/i18n";

export default async function CourseFiles({ code, lang, t }: { code: string; lang: Locale; t: Dict }) {
  await connection();
  const { data } = await supabase
    .from("resources")
    .select("*")
    .eq("course_code", code)
    .eq("status", "approved")
    .order("created_at", { ascending: false });
  const files = (data ?? []) as Resource[];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {kinds.map((k) => {
        const list = files.filter((f) => f.kind === k);
        return (
          <section key={k} className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 font-semibold">{t.kindLabels[k]}</h2>
            {list.length === 0 ? (
              <p className="text-sm text-slate-500">{t.empty}</p>
            ) : (
              <ul className="space-y-3">
                {list.map((f) => (
                  <li key={f.id} className="text-sm">
                    <div className="font-medium">{f.title}</div>
                    {f.description && <div className="text-slate-500">{f.description}</div>}
                    <div className="mt-1 flex gap-3">
                      <Link href={`/${lang}/file/${f.id}`} className="text-indigo-700 underline">{t.view}</Link>
                      <a href={`${fileUrl(f.file_path)}?download=`} className="text-indigo-700 underline">{t.download}</a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
