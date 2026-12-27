"use client";
import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { useSaved } from "@/lib/quizRun";

/** What this student did with a quiz before, from their own device. */
export function QuizStatus({ quizId, t }: { quizId: string; t: Dict }) {
  const { best } = useSaved(quizId);
  return best ? <span className="font-medium text-good">{t.bestScore}: <bdi className="tabular-nums">{best.score} {t.outOf} {best.total}</bdi></span> : null;
}

/** The answer sheet at a glance: a bubble per question, filled in for as many as the student got right in one attempt. */
export function QuizBubbles({ quizId, total }: { quizId: string; total: number }) {
  const { best, most = best?.score ?? 0 } = useSaved(quizId);
  const bubbles = Math.min(total, 60);
  const filled = total ? Math.round((most / total) * bubbles) : 0;
  return (
    <span aria-hidden className="mt-4 flex flex-wrap gap-1.5">
      {Array.from({ length: bubbles }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full border-[1.5px] ${i < filled ? "border-good bg-good" : "border-edge bg-white"}`} />)}
    </span>
  );
}

/** `sign` is the quiz as it is now: an attempt from before an edit cannot be continued, so it isn't offered. */
export function QuizLink({ quizId, sign, href, t }: { quizId: string; sign: string; href: string; t: Dict }) {
  const { run } = useSaved(quizId);
  return <Link href={href} className="btn btn-solid max-sm:w-full">{run?.sign === sign ? t.resume : t.startQuiz}</Link>;
}
