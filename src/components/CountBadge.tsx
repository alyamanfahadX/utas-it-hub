"use client";
import { use } from "react";
import type { ContentCounts } from "@/lib/content";
import { countOf, type Locale } from "@/lib/i18n";

/**
 * The ribbon of a course that has something in it: how many files and quizzes, hanging off
 * the foot of the notebook. Renders nothing for an empty course. The parent reads
 * [data-ribbon] to fill in its cover, so it must be positioned.
 */
export default function CountBadge({ counts, code, lang, large = false }: {
  counts: Promise<ContentCounts>; code: string; lang: Locale; large?: boolean;
}) {
  const c = use(counts)[code];
  if (!c) return null;
  const detail = [c.files > 0 && countOf(lang, "file", c.files), c.quizzes > 0 && `${c.quizzes} Quiz`].filter(Boolean).join(lang === "ar" ? "، " : ", ");
  return (
    <span data-ribbon className={`ribbon absolute flex justify-center font-bold leading-none tabular-nums text-ink ${large
      ? "end-5 top-full -mt-14 h-24 w-14 pt-5 text-xl [--notch:14px] sm:end-8 sm:-mt-20 sm:h-32 sm:w-18 sm:pt-7 sm:text-2xl sm:[--notch:18px]"
      : "-bottom-1.5 end-3 h-9 w-6 pt-2 text-xs"}`}>
      <span aria-hidden>{c.files + c.quizzes}</span><span className="sr-only">{detail}</span>
    </span>
  );
}
