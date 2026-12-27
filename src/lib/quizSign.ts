/** Fingerprint of a quiz's questions: it changes when one is edited, so an attempt from before the edit is not resumed. */
export const signOf = (questions: { id: string; options: string[] }[]) => {
  let h = 5381;
  for (const c of questions.map((q) => [q.id, ...q.options].join("\u0001")).join("\u0002")) h = (h * 33 + c.codePointAt(0)!) >>> 0;
  return h.toString(36);
};
