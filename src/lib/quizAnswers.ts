import { supabase, type AnsweredQuestion, type QuizQuestion } from "@/lib/supabase";

/**
 * The questions with their answers, or null when they could not be loaded. The page never carries the answers itself:
 * they are asked for when they are due, at the start of a practice or once an exam is handed in.
 */
export async function loadAnswers(quizId: string, questions: QuizQuestion[]): Promise<QuizQuestion[] | null> {
  const { data, error } = await supabase.rpc("quiz_answers", { p_quiz: quizId });
  if (error) return null;
  const answers = new Map((data as AnsweredQuestion[]).map((a) => [a.id, a]));
  // The team may have edited the quiz since this page was opened. A question they removed drops out,
  // and the right option is found by its words, in case it moved.
  const ready = questions.flatMap((q) => {
    const a = answers.get(q.id);
    if (!a) return [];
    const at = q.options.indexOf(a.options[a.correct_index]);
    return [{ ...q, correct_index: at < 0 ? a.correct_index : at, explanation: a.explanation }];
  });
  return ready.length ? ready : null;
}
