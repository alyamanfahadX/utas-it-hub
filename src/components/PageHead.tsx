import Link from "next/link";
import type { ReactNode } from "react";

/** Title of a page that is read on paper. It sits on the desk, above the sheet: where you came from, the title, one action. */
export default function PageHead({ back, title, children, action }: {
  back?: { href: string; label: ReactNode }; title: ReactNode; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="page flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pb-9 pt-8 sm:pb-12 sm:pt-12">
      <div className="min-w-0 max-w-4xl">
        {back && <Link href={back.href} className="link-desk mb-2 inline-block py-1 text-sm">{back.label}</Link>}
        <h1 className="text-3xl [overflow-wrap:anywhere]">{title}</h1>
        {children && <div className="mt-3 text-haze">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** The same head while its words are loading. It takes up the same height, so nothing jumps when they arrive. */
export function PageHeadSkeleton() {
  return (
    <div className="page pb-9 pt-8 sm:pb-12 sm:pt-12" aria-hidden>
      <div className="mb-2 h-8 w-44 rounded-lg bg-ink-2" />
      <div className="h-[calc(var(--text-3xl)*1.3)] w-2/3 max-w-2xl rounded-lg bg-ink-2" />
      <div className="mt-3 h-7 w-28 rounded-lg bg-ink-2" />
    </div>
  );
}
