import { useMemo, useSyncExternalStore } from "react";
import type { QuizQuestion } from "@/lib/supabase";

export type Mode = "practice" | "exam";
/** One question of a sitting. `order` is how the options are shown; `picked` is the option's place in the database. */
export type RunItem = { id: string; order: number[]; picked: number | null; checked: boolean; flagged: boolean };
export type Run = {
  mode: Mode;
  /** "mistakes" goes over questions the student got wrong, and never counts as a score. */
  scope: "quiz" | "mistakes";
  /** Fingerprint of the questions, so a sitting saved before an edit is not resumed. */
  sign: string;
  items: RunItem[];
  index: number;
  /** Seconds. */
  spent: number;
  limit: number | null;
};
export type Best = { score: number; total: number };
export type Saved = { best?: Best; tries: number; mistakes: string[]; run?: Run };

const SECONDS_PER_QUESTION = 60;

export const signOf = (questions: QuizQuestion[]) => {
  let h = 5381;
  for (const c of questions.map((q) => [q.id, q.correct_index, ...q.options].join("\u0001")).join("\u0002")) h = (h * 33 + c.codePointAt(0)!) >>> 0;
  return h.toString(36);
};

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "All of the above" or "Option B is wrong because..." only make sense in the written order. */
const refersToOrder = (q: QuizQuestion) =>
  /\b(above|below|both|neither|[A-F] (and|or|&) [A-F])\b|سبق|أعلاه|كلاهما|كليهما|جميع الخيارات/i.test(q.options.join("\n"))
  || /\b(option|choice|answer)s? \(?[A-F]\b|الخيار|الإجابة [أ-د]\b/i.test(q.explanation ?? "");

/** Practice follows the order of the file; an exam mixes the questions too. */
export function makeRun(questions: QuizQuestion[], { mode, count = questions.length, scope = "quiz", sign }: {
  mode: Mode; count?: number; scope?: Run["scope"]; sign: string;
}): Run {
  const mixed = shuffle(questions).slice(0, count);
  const picks = mode === "exam" ? mixed : questions.filter((q) => mixed.includes(q));
  return {
    mode, scope, sign, index: 0, spent: 0,
    limit: mode === "exam" ? picks.length * SECONDS_PER_QUESTION : null,
    items: picks.map((q) => {
      const order = q.options.map((_, i) => i);
      return { id: q.id, order: refersToOrder(q) ? order : shuffle(order), picked: null, checked: false, flagged: false };
    }),
  };
}

export const minutesFor = (count: number) => Math.round((count * SECONDS_PER_QUESTION) / 60);
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/* Scores, mistakes and an unfinished sitting stay on the student's own device: the site has no student accounts. */
const PREFIX = "utas-it-hub:quiz:";
const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => { listeners.delete(fn); window.removeEventListener("storage", fn); };
};
const read = (quizId: string) => {
  try { return localStorage.getItem(PREFIX + quizId) ?? memory.get(quizId) ?? ""; } catch { return memory.get(quizId) ?? ""; }
};
function parse(raw: string): Saved {
  try {
    const saved: Saved = { tries: 0, mistakes: [], ...JSON.parse(raw || "{}") };
    // Older attempts could save index -1 after the last blank was answered.
    if (saved.run && !saved.run.items?.length) delete saved.run;
    if (saved.run && !saved.run.items[saved.run.index]) saved.run.index = 0;
    return saved;
  } catch { return { tries: 0, mistakes: [] }; }
}
export const getSaved = (quizId: string) => parse(read(quizId));
export function updateSaved(quizId: string, change: (saved: Saved) => Saved) {
  const raw = JSON.stringify(change(getSaved(quizId)));
  memory.set(quizId, raw);
  try { localStorage.setItem(PREFIX + quizId, raw); } catch { /* storage blocked: keep it for this visit */ }
  listeners.forEach((fn) => fn());
}
export function useSaved(quizId: string): Saved {
  const raw = useSyncExternalStore(subscribe, () => read(quizId), () => "");
  return useMemo(() => parse(raw), [raw]);
}

export const isRight = (item: RunItem, q: QuizQuestion) => item.picked === q.correct_index;

/** Close a sitting: keep the best score, and update the list of questions to go over again. */
export function finishRun(quizId: string, run: Run, byId: Map<string, QuizQuestion>) {
  const right = new Set(run.items.filter((i) => isRight(i, byId.get(i.id)!)).map((i) => i.id));
  const before = getSaved(quizId).best;
  updateSaved(quizId, (s) => {
    const mistakes = [...new Set([...s.mistakes.filter((id) => byId.has(id)), ...run.items.map((i) => i.id)])].filter((id) => !right.has(id));
    if (run.scope === "mistakes") return { ...s, mistakes, run: undefined };
    const now = { score: right.size, total: run.items.length };
    return { ...s, mistakes, run: undefined, tries: s.tries + 1, best: isBetter(now, s.best) ? now : s.best };
  });
  return { score: right.size, before };
}
const isBetter = (a: Best, b?: Best) => !b || a.score / a.total > b.score / b.total || (a.score / a.total === b.score / b.total && a.total > b.total);
