import Link from "next/link";
import type { ReactNode } from "react";
import { familyOf } from "@/lib/family";

/** Keep a trailing numeral ("Project II") on the same line as the word before it. */
export const tidyName = (name: string) => name.replace(/ (I{1,3}|\(\w+\))$/, "\u00a0$1");

/** A course as a small notebook. The cover colour is its subject family. */
export default function CourseTile({ code, name, lang, badge, dimmed = false, className = "" }: {
  code: string; name: string; lang: string; badge?: ReactNode; dimmed?: boolean; className?: string;
}) {
  return (
    <Link href={`/${lang}/course/${code}`} data-code={code} data-fam={familyOf(code)} prefetch={false}
      className={`notebook group/tile flex min-h-[5.75rem] flex-col justify-between gap-1.5 bg-cover-fam px-3 py-2.5 text-on-fam transition-[opacity,translate] duration-150 hover:-translate-y-0.5 focus-visible:-translate-y-0.5 ${dimmed ? "opacity-20" : ""} ${className}`}>
      <span className="text-[1.0625rem] font-semibold leading-[1.12]"><bdi lang="en">{tidyName(name)}</bdi></span>
      <span className="flex min-h-6 flex-wrap items-end justify-between gap-x-1 gap-y-1.5">
        <span dir="ltr" lang="en" className="text-[0.9375rem] leading-none tabular-nums">{code}</span>
        {badge}
      </span>
    </Link>
  );
}
