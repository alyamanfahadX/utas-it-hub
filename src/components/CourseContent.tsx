import Link from "next/link";
import FileRow from "@/components/FileRow";
import { PlusIcon } from "@/components/icons";
import LoadFailed from "@/components/LoadFailed";
import { QuizBubbles, QuizLink, QuizStatus } from "@/components/QuizStatus";
import { getCourseContent } from "@/lib/content";
import { countOf, type Dict, type Locale } from "@/lib/i18n";
import { kinds, type ResourceKind } from "@/lib/supabase";

const titleOf = { slides: "slides", summary: "summaries", questions: "questions" } as const;

export function CourseContentSkeleton() {
  return <div className="space-y-3 border-t-2 border-line pt-5" aria-hidden><div className="h-10 w-48 rounded-lg bg-wash" />{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-lg bg-wash" />)}</div>;
}

/** Everything published for one course. Kinds with nothing in them become places to add the first one. */
export default async function CourseContent({ code, lang, t }: { code: string; lang: Locale; t: Dict }) {
  const content = await getCourseContent(code);
  if (!content) return <LoadFailed t={t} />;
  const { files, quizzes } = content;
  const groups = kinds.map((kind) => ({ kind, list: files.filter((f) => f.kind === kind) }));
  const missing = groups.filter((g) => g.list.length === 0).map((g) => g.kind);

  if (files.length === 0 && quizzes.length === 0) {
    return (
      <section aria-labelledby="empty">
        <h2 id="empty" className="text-3xl">{t.courseEmpty}</h2>
        <p className="mt-2 max-w-xl text-lg text-soft">{t.courseEmptyText}</p>
        <div className="mt-8"><AddFirst missing={missing} code={code} lang={lang} t={t} /></div>
      </section>
    );
  }

  return (
    <div className="space-y-16 sm:space-y-20">
      {quizzes.length > 0 && (
        <Section id="quizzes" title={t.quizzes}>
          <ul className={`grid gap-4 ${quizzes.length > 1 ? "xl:grid-cols-2" : ""}`}>
            {quizzes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-xl bg-wash p-5 sm:px-8 sm:py-7">
                <div className="min-w-0 flex-[1_1_16rem]">
                  <h3 className="text-lg leading-snug [overflow-wrap:anywhere]"><bdi>{q.title}</bdi></h3>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-soft"><span>{countOf(lang, "question", q.total)}</span><QuizStatus quizId={q.id} t={t} /></p>
                  <QuizBubbles quizId={q.id} total={q.total} />
                </div>
                <QuizLink quizId={q.id} sign={q.sign} href={`/${lang}/quiz/${q.id}`} t={t} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {groups.map(({ kind, list }) => list.length > 0 && (
        <Section key={kind} id={kind} title={t[titleOf[kind]]} note={countOf(lang, "file", list.length)}>
          <ul className="-mt-4">{list.map((f) => <FileRow key={f.id} file={f} lang={lang} t={t} />)}</ul>
        </Section>
      ))}
      {missing.length > 0 && (
        <Section id="missing" title={t.stillMissing} note={t.beFirst}><AddFirst missing={missing} code={code} lang={lang} t={t} /></Section>
      )}
    </div>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-12 gap-y-6 border-t-2 border-ink pt-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <h2 id={id} className="text-2xl">{title}</h2>
        {note && <p className="text-soft">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** An empty page for each kind of file nobody has added yet. Pressing one starts the form with that kind chosen. */
function AddFirst({ missing, code, lang, t }: { missing: ResourceKind[]; code: string; lang: Locale; t: Dict }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-3">
      {missing.map((kind) => (
        <li key={kind} className="grid">
          <Link href={`/${lang}/contribute?course=${code}&kind=${kind}`}
            className="group flex items-center gap-4 rounded-xl border-2 border-dashed border-line-2 p-5 font-medium transition-colors hover:border-ink sm:min-h-44 sm:flex-col sm:items-start sm:justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-wash transition-colors group-hover:bg-ribbon"><PlusIcon /></span>
            <span className="text-lg leading-snug">{t.addKind[kind]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
