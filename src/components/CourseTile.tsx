import { ViewTransition, type ReactNode } from "react";
import IntentLink from "@/components/IntentLink";
import { familyOf } from "@/lib/family";
import { tidyName } from "@/lib/format";
import { coverMotion, openCourse } from "@/lib/motion";

// map: a fixed cell of the course map. desk: on its own page of courses. row: a wide, low one next to its wires.
const sizes = { map: "justify-between gap-1.5 px-[0.6875rem] py-2.5", desk: "min-h-34 justify-between gap-3 px-4 pb-3.5 pt-3 text-[0.9375rem] sm:text-base", row: "justify-center gap-2 px-4 py-2.5 text-[0.9375rem]" };

/**
 * A course as a small notebook on the desk: unlit while it is empty, lit once `badge` hangs a ribbon on it.
 * Opening it grows it into the cover of its page, so a page may only show each course once.
 */
export default function CourseTile({ code, name, lang, badge, size = "map", faded = false, active = false }: {
  code: string; name: string; lang: string; badge?: ReactNode; size?: keyof typeof sizes; faded?: boolean; active?: boolean;
}) {
  return (
    <ViewTransition name={`course-${code}`} share={coverMotion(code)} default="none">
      <IntentLink href={`/${lang}/course/${code}`} transitionTypes={openCourse(code)} data-code={code} data-fam={familyOf(code)}
        className={`notebook group/tile relative flex flex-col bg-dim text-white outline-white transition-[opacity,background-color] duration-(--change) hover:outline-[2.5px] has-[[data-ribbon]]:bg-cover ${active ? "outline-[2.5px]" : ""} ${faded ? "opacity-25" : ""} ${sizes[size]}`}>
        <span className={`font-medium leading-[1.26] ${size === "map" ? "line-clamp-4 max-[22.5rem]:line-clamp-5" : ""}`}><bdi lang="en">{tidyName(name)}</bdi></span>
        <span dir="ltr" lang="en" className="self-start text-xs leading-none tabular-nums text-lite group-has-[[data-ribbon]]/tile:text-white">{code}</span>
        {badge}
      </IntentLink>
    </ViewTransition>
  );
}
