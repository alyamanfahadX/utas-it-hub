import Link from "next/link";
import { connection } from "next/server";
import { DownloadIcon, EyeIcon, NoteIcon, QuestionIcon, SlidesIcon } from "@/components/icons";
import { fileUrl, kinds, supabase, type Resource, type ResourceKind } from "@/lib/supabase";
import type { Dict, Locale } from "@/lib/i18n";

const kindStyle: Record<ResourceKind, { icon: typeof SlidesIcon; tint: string }> = {
  slides: { icon: SlidesIcon, tint: "bg-sky-50 text-sky-600" },
  summary: { icon: NoteIcon, tint: "bg-emerald-50 text-emerald-600" },
  questions: { icon: QuestionIcon, tint: "bg-amber-50 text-amber-600" },
};

export function CourseFilesSkeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {[0, 1, 2].map((i) => <div key={i} className="card h-56 animate-pulse bg-slate-100/60" />)}
    </div>
  );
}

export default async function CourseFiles({ code, lang, t }: { code: string; lang: Locale; t: Dict }) {
  await connection();
  const { data } = await supabase.from("resources").select("*").eq("course_code", code).eq("status", "approved").order("created_at", { ascending: false });
  const files = (data ?? []) as Resource[];
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {kinds.map((k) => {
        const list = files.filter((f) => f.kind === k);
        const { icon: Icon, tint } = kindStyle[k];
        return (
          <section key={k} className="card flex flex-col p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tint}`}><Icon className="h-5 w-5" /></span>
                <h2 className="text-lg font-bold text-slate-900">{t.kindLabels[k]}</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">{list.length}</span>
            </div>
            {list.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-500">{t.filesSoon}</p>
                <Link href={`/${lang}/contribute?course=${code}`} className="mt-1 text-sm text-brand-600 hover:underline">{t.beFirst}</Link>
              </div>
            ) : (
              <ul className="space-y-2">
                {list.map((f) => (
                  <li key={f.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 transition hover:border-brand-500/30 hover:bg-white">
                    <div className="font-semibold text-slate-800">{f.title}</div>
                    {f.description && <div className="mt-0.5 line-clamp-2 text-sm text-slate-500">{f.description}</div>}
                    <div className="mt-3 flex gap-2">
                      <Link href={`/${lang}/file/${f.id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
                        <EyeIcon className="h-4 w-4" />{t.view}
                      </Link>
                      <a href={`${fileUrl(f.file_path)}?download=`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <DownloadIcon className="h-4 w-4" />{t.download}
                      </a>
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
