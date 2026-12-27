"use client";
import { use, type CSSProperties } from "react";
import type { ContentCounts } from "@/lib/content";
import { familyOf } from "@/lib/family";
import { countOf, type Locale } from "@/lib/i18n";

/** A course as a swatch of its colour, for showing a whole pile in one line. */
export function CourseSwatch({ counts, code }: { counts: Promise<ContentCounts | null>; code: string }) {
  return <Swatch code={code} lit={Boolean(use(counts)?.[code])} />;
}
export const Swatch = ({ code, lit = false }: { code: string; lit?: boolean }) => (
  <span data-fam={familyOf(code)} className={`h-7 flex-1 rounded-e-[4px] rounded-s-[1px] ${lit ? "bg-cover" : "bg-dim"}`} />
);

/**
 * The ribbon of a course that has something in it: how many files and quizzes, hanging off
 * the foot of the notebook. Renders nothing for an empty course. The parent reads
 * [data-ribbon] to light up its cover, so it must be positioned.
 */
export default function CountBadge({ counts, code, lang, className = "-bottom-[7px] end-3 h-[2.375rem] w-[1.625rem] text-sm [--notch:7px] [--pad:0.5rem]" }: {
  counts: Promise<ContentCounts | null>; code: string; lang: Locale; className?: string;
}) {
  const c = use(counts)?.[code];
  if (!c) return null;
  const detail = [c.files > 0 && countOf(lang, "file", c.files), c.quizzes > 0 && `${c.quizzes} Quiz`].filter(Boolean).join(lang === "ar" ? "، " : ", ");
  return (
    <span data-ribbon className={`ribbon-slot absolute block ${className}`} style={{ "--at": `${(Number(code.slice(-2)) % 5) * 70}ms` } as CSSProperties}>
      <span className="ribbon flex h-full justify-center pt-(--pad) font-bold leading-none tabular-nums text-ink"><span aria-hidden>{c.files + c.quizzes}</span></span>
      <span className="sr-only">{detail}</span>
    </span>
  );
}
