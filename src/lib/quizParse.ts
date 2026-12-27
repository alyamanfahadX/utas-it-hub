/** `id` is set once a question is saved, so an edit keeps its reports and students' progress. */
export type DraftQuestion = { id?: string; question: string; options: string[]; correct: number; explanation: string };

export const emptyQuestion = (): DraftQuestion => ({ question: "", options: ["", "", "", ""], correct: -1, explanation: "" });

/**
 * Parse pasted questions like:
 *   1. What is X?
 *   A) first
 *   B) second *
 *   Answer: B            (optional, instead of the *; الإجابة: ب works too)
 *   Explanation: ...     (optional)
 */
export function parseQuestions(text: string): DraftQuestion[] {
  const blocks: (DraftQuestion & { labels: string[]; answer?: string })[] = [];
  let cur: (typeof blocks)[number] | null = null;
  const optRe = /^\s*(?:\(?([A-Fa-fأ-ي])ـ?[).:\-]|[-•])\s*(.+)$/;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    // One letter on its own: "Answer: Binary tree" is not an answer B.
    const ans = line.match(/^(?:(?:correct )?answer|ans|(?:الإجابة|الاجابة|الجواب)(?: الصحيحة| الصحيح)?)\s*[:：]\s*\(?([A-Fأ-ي])ـ?(?!\p{L})/iu);
    if (ans && cur) { cur.answer = plain(ans[1]); continue; }
    const exp = line.match(/^(?:explanation|الشرح)\s*[:：]\s*(.+)$/i);
    if (exp && cur) { cur.explanation = exp[1]; continue; }
    const q = line.match(/^(?:Q?\d+|س\d+)\s*[).:\-]\s*(.+)$/i);
    if (q) { cur = { question: q[1], options: [], correct: -1, explanation: "", labels: [] }; blocks.push(cur); continue; }
    const o = line.match(optRe);
    if (o && cur) {
      let opt = o[2].trim();
      if (/\*\s*$/.test(opt) || /\(correct\)\s*$/i.test(opt)) {
        opt = opt.replace(/\s*(\*|\(correct\))\s*$/i, "");
        cur.correct = cur.options.length;
      }
      cur.options.push(opt);
      cur.labels.push(plain(o[1] ?? ""));
      continue;
    }
    if (cur && cur.options.length === 0) cur.question += "\n" + line;
  }
  return blocks.filter((b) => b.question && b.options.length >= 2).map(({ labels, answer, ...b }) => ({
    ...b, options: b.options.slice(0, 6), correct: answer === undefined ? b.correct : placeOf(answer, labels),
  }));
}

const plain = (letter: string) => letter.toUpperCase().replace(/[أإآ]/, "ا");
/** The option an answer's letter stands for: the one with that letter in front, or else its place in the alphabet. */
const placeOf = (answer: string, labels: string[]) =>
  labels.includes(answer) ? labels.indexOf(answer) : Math.max("ABCDEF".indexOf(answer), "ابجدهو".indexOf(answer));

export const isComplete = (q: DraftQuestion) =>
  q.question.trim() !== "" && q.options.filter((o) => o.trim()).length >= 2 && q.correct >= 0 && (q.options[q.correct] ?? "").trim() !== "";
