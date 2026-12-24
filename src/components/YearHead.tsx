import { ViewTransition, type ReactNode } from "react";
import YearBook from "@/components/YearBook";

/** Top of a year's pages: its notebook, carried over from the home page, next to the title. */
export default function YearHead({ n, title, back, children }: { n: number; title: ReactNode; back?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page flex items-start gap-5 pt-8 sm:gap-9 sm:pt-12">
      <ViewTransition name={`year-${n}`} share="book" default="none"><YearBook n={n} order={0} className="w-24 shrink-0 sm:w-40" /></ViewTransition>
      <div className="min-w-0 self-center">
        {back}
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}
