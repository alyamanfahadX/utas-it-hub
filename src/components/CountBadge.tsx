"use client";
import { use } from "react";
import { NoteIcon, QuestionIcon } from "@/components/icons";
import type { ContentCounts } from "@/lib/content";
import { countOf, type Locale } from "@/lib/i18n";

/** What a course already has: files and quizzes. Renders nothing for an empty course. */
export default function CountBadge({ counts, code, lang }: { counts: Promise<ContentCounts>; code: string; lang: Locale }) {
  const c = use(counts)[code];
  if (!c) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-white px-1 py-1 text-[0.9375rem] font-bold leading-none text-ink">
      {c.files > 0 && <span className="inline-flex items-center gap-0.5"><NoteIcon className="h-3.5 w-3.5" aria-hidden /><span aria-hidden>{c.files}</span><span className="sr-only">{countOf(lang, "file", c.files)}</span></span>}
      {c.quizzes > 0 && <span className="inline-flex items-center gap-0.5"><QuestionIcon className="h-3.5 w-3.5" aria-hidden /><span aria-hidden>{c.quizzes}</span><span className="sr-only">Quiz</span></span>}
    </span>
  );
}
