import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import PageHeader, { Container } from "@/components/PageHeader";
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
      <PageHeader crumbs={[{ label: t.navHome, href: `/${lang}` }, { label: course ? course.en : quiz.course_code, href: `/${lang}/course/${quiz.course_code}` }, { label: t.quiz }]}>
        <p className="text-sm text-slate-500"><span dir="ltr" className="font-mono">{quiz.course_code}</span> · {t.quiz} · {questions.length} {t.questionsCount}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{quiz.title}</h1>
        {quiz.description && <p className="mt-2 max-w-2xl text-slate-500">{quiz.description}</p>}
      </PageHeader>
      <Container className="max-w-3xl py-8">
        <QuizPlayer questions={questions} t={t} backHref={`/${lang}/course/${quiz.course_code}`} />
      </Container>
    </>
  );
}

export default function QuizPage({ params }: PageProps<"/[lang]/quiz/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-96 max-w-3xl animate-pulse rounded-xl bg-slate-100" />}>
      <QuizView params={params} />
    </Suspense>
  );
}
