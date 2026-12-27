import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import LoadFailed from "@/components/LoadFailed";
import PageHead, { PageHeadSkeleton } from "@/components/PageHead";
import PageMotion from "@/components/PageMotion";
import QuizPlayer from "@/components/QuizPlayer";
import { getCourse } from "@/lib/catalog";
import { countOf, getDict, isLocale } from "@/lib/i18n";
import { supabase, type Quiz, type QuizQuestion } from "@/lib/supabase";

export const metadata: Metadata = { robots: { index: false } };

async function QuizView({ params }: { params: Promise<{ lang: string; id: string }> }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = getDict(lang);
  // The answers stay in the database until they are due: see src/lib/quizAnswers.ts.
  const { data, error } = await supabase.from("quizzes").select("id,course_code,title,description,quiz_questions(id,question,options,fixed_order)")
    .eq("id", id).order("position", { referencedTable: "quiz_questions" }).maybeSingle();
  if (error) return <LoadFailed t={t} desk className="page min-h-[60dvh] pt-14 sm:pt-24" />;
  const quiz = data as (Pick<Quiz, "id" | "course_code" | "title" | "description"> & { quiz_questions: QuizQuestion[] }) | null;
  if (!quiz) notFound();
  const questions = quiz.quiz_questions;
  const course = getCourse(quiz.course_code);
  const back = `/${lang}/course/${quiz.course_code}`;
  return (
    <>
      <PageHead back={{ href: back, label: <bdi lang="en">{course?.en ?? quiz.course_code}</bdi> }} title={<bdi>{quiz.title}</bdi>}>
        {quiz.description && <p><bdi>{quiz.description}</bdi></p>}
        <p>{countOf(lang, "question", questions.length)}</p>
      </PageHead>
      <div className="sheet"><div className="page min-h-[60dvh] pb-20 pt-10 sm:pt-14"><QuizPlayer quizId={quiz.id} questions={questions} lang={lang} t={t} backHref={back} /></div></div>
    </>
  );
}

function QuizSkeleton() {
  return (
    <>
      <PageHeadSkeleton />
      <div className="sheet" aria-hidden>
        <div className="page min-h-[60dvh] pb-20 pt-10 sm:pt-14">
          <div className="h-11 w-52 rounded-lg bg-wash" />
          <div className="mt-6 grid max-w-[50rem] gap-4 sm:grid-cols-2"><div className="h-52 rounded-lg bg-wash" /><div className="h-52 rounded-lg bg-wash" /></div>
        </div>
      </div>
    </>
  );
}

export default function QuizPage({ params }: PageProps<"/[lang]/quiz/[id]">) {
  return (
    <PageMotion>
      <Suspense fallback={<QuizSkeleton />}>
        <QuizView params={params} />
      </Suspense>
    </PageMotion>
  );
}
