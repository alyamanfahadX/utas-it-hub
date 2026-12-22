import Link from "next/link";
import type { ReactNode } from "react";
import { familyOf } from "@/lib/family";

/** Keep a trailing numeral ("Project II") on the same line as the word before it. */
export const tidyName = (name: string) => name.replace(/ (I{1,3}|\(\w+\))$/, "\u00a0$1");

/** A course as a small notebook: pale while it is empty, filled once `badge` hangs a ribbon on it. */
export default function CourseTile({ code, name, lang, badge, dimmed = false, active = false, className = "" }: {
  code: string; name: string; lang: string; badge?: ReactNode; dimmed?: boolean; active?: boolean; className?: string;
}) {
  return (
    <Link href={`/${lang}/course/${code}`} data-code={code} data-fam={familyOf(code)} prefetch={false}
      className={`notebook group/tile relative flex min-h-[6rem] flex-col justify-between gap-2 bg-tint px-3 pb-2.5 pt-3 ring-ink transition-[opacity,background-color,box-shadow] duration-150 hover:ring-2 has-[[data-ribbon]]:bg-cover has-[[data-ribbon]]:text-white ${active ? "ring-2" : ""} ${dimmed ? "opacity-25" : ""} ${className}`}>
      <span className="text-sm font-medium leading-[1.3]"><bdi lang="en">{tidyName(name)}</bdi></span>
      <span dir="ltr" lang="en" className="self-start text-xs leading-none tabular-nums text-deep group-has-[[data-ribbon]]/tile:text-white/85">{code}</span>
      {badge}
    </Link>
  );
}
