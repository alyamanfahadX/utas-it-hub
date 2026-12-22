/** `id` is set once a question is saved, so an edit keeps its reports and students' progress. */
export type DraftQuestion = { id?: string; question: string; options: string[]; correct: number; explanation: string };

export const emptyQuestion = (): DraftQuestion => ({ question: "", options: ["", "", "", ""], correct: -1, explanation: "" });

/**
 * Parse pasted questions like:
 *   1. What is X?
 *   A) first
 *   B) second *
 *   Answer: B            (optional, instead of the *)
 *   Explanation: ...     (optional)
 */
export function parseQuestions(text: string): DraftQuestion[] {
  const blocks: DraftQuestion[] = [];
  let cur: DraftQuestion | null = null;
  const optRe = /^\s*(?:\(?([A-Fa-fأ-ي])[).:\-]|[-•])\s*(.+)$/;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const ans = line.match(/^(?:answer|ans|الإجابة|الاجابة)\s*[:：]\s*([A-Fa-f])/i);
    if (ans && cur) { cur.correct = ans[1].toUpperCase().charCodeAt(0) - 65; continue; }
    const exp = line.match(/^(?:explanation|الشرح)\s*[:：]\s*(.+)$/i);
    if (exp && cur) { cur.explanation = exp[1]; continue; }
    const q = line.match(/^(?:Q?\d+|س\d+)\s*[).:\-]\s*(.+)$/i);
    if (q) { cur = { question: q[1], options: [], correct: -1, explanation: "" }; blocks.push(cur); continue; }
    const o = line.match(optRe);
    if (o && cur) {
      let opt = o[2].trim();
      if (/\*\s*$/.test(opt) || /\(correct\)\s*$/i.test(opt)) {
        opt = opt.replace(/\s*(\*|\(correct\))\s*$/i, "");
        cur.correct = cur.options.length;
      }
      cur.options.push(opt);
      continue;
    }
    if (cur && cur.options.length === 0) cur.question += "\n" + line;
  }
  return blocks.filter((b) => b.question && b.options.length >= 2).map((b) => ({ ...b, options: b.options.slice(0, 6) }));
}

export const isComplete = (q: DraftQuestion) =>
  q.question.trim() !== "" && q.options.filter((o) => o.trim()).length >= 2 && q.correct >= 0 && (q.options[q.correct] ?? "").trim() !== "";
