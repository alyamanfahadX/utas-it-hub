"use client";
import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { useSaved } from "@/lib/quizRun";

/** What this student did with a quiz before, from their own device. */
export function QuizStatus({ quizId, t }: { quizId: string; t: Dict }) {
  const { best } = useSaved(quizId);
  return best ? <span className="font-medium text-good">{t.bestScore}: <bdi className="tabular-nums">{best.score} {t.outOf} {best.total}</bdi></span> : null;
}

export function QuizLink({ quizId, href, t }: { quizId: string; href: string; t: Dict }) {
  const { run } = useSaved(quizId);
  return <Link href={href} className="btn btn-solid max-sm:w-full">{run ? t.resume : t.startQuiz}</Link>;
}
