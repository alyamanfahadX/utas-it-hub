import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import PageHeader from "@/components/PageHeader";
import QuizPlayer from "@/components/QuizPlayer";
import { getCourse } from "@/lib/catalog";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { supabase, type Quiz, type QuizQuestion } from "@/lib/supabase";

async function QuizView({ params }: { params: Promise<{ lang: string; id: string }> }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = getDict(lang as Locale);
  const { data } = await supabase.from("quizzes").select("*").eq("id", id).maybeSingle();
  const quiz = data as Quiz | null;
  if (!quiz) notFound();
  const { data: qs } = await supabase.from("quiz_questions").select("*").eq("quiz_id", id).order("position");
  const questions = (qs ?? []) as QuizQuestion[];
  const course = getCourse(quiz.course_code);
  return (
    <>
      <PageHeader back={`/${lang}/course/${quiz.course_code}`} backLabel={course ? (lang === "ar" ? course.ar : course.en) : quiz.course_code}>
        <span className="inline-block rounded-lg bg-white/15 px-3 py-1 text-sm font-medium text-white">{t.quiz} · {questions.length} {t.questionsCount}</span>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{quiz.title}</h1>
        {quiz.description && <p className="mt-2 max-w-2xl text-brand-100">{quiz.description}</p>}
      </PageHeader>
      <div className="relative z-10 mx-auto -mt-6 max-w-3xl px-4 pb-16 sm:px-6">
        <QuizPlayer questions={questions} t={t} backHref={`/${lang}/course/${quiz.course_code}`} />
      </div>
    </>
  );
}

export default function QuizPage({ params }: PageProps<"/[lang]/quiz/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-96 max-w-3xl animate-pulse rounded-2xl bg-slate-100" />}>
      <QuizView params={params} />
    </Suspense>
  );
}
