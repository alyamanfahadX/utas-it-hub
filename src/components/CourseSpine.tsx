import type { ReactNode } from "react";
import IntentLink from "@/components/IntentLink";
import { familyOf } from "@/lib/family";
import { tidyName } from "@/lib/format";

/** A course seen from the side, for piling up: one line high, with its ribbon sticking out of the open edge. */
export default function CourseSpine({ code, name, lang, badge }: { code: string; name: string; lang: string; badge?: ReactNode }) {
  return (
    <IntentLink href={`/${lang}/course/${code}`} data-fam={familyOf(code)}
      className="group/tile relative flex min-h-12 flex-col justify-center gap-1.5 rounded-s-[14px] rounded-e-[3px] bg-dim py-2 pe-9 ps-4 text-white outline-white transition-[background-color] duration-(--change) hover:z-10 hover:outline-[2.5px] focus-visible:z-10 has-[[data-ribbon]]:bg-cover">
      <span className="text-[0.9375rem] font-medium leading-[1.22]"><bdi lang="en">{tidyName(name)}</bdi></span>
      <span dir="ltr" lang="en" className="self-start text-xs leading-none tabular-nums text-lite group-has-[[data-ribbon]]/tile:text-white">{code}</span>
      {badge}
    </IntentLink>
  );
}
