import Link from "next/link";
import { Fragment, type ReactNode } from "react";

export type Crumb = { label: string; href?: string };

/** Breadcrumbs + page title block. Content stays on the page background, no banner. */
export default function PageHeader({ crumbs, children, actions }: { crumbs: Crumb[]; children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mx-auto max-w-6xl px-4 pt-6 sm:px-8 lg:pt-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
        {crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <span aria-hidden className="text-slate-300">/</span>}
            {c.href ? (
              <Link href={c.href} className="rounded transition-colors hover:text-slate-900"><bdi>{c.label}</bdi></Link>
            ) : (
              <span aria-current="page" className="text-slate-900"><bdi>{c.label}</bdi></span>
            )}
          </Fragment>
        ))}
      </nav>
      <div className="mt-8 flex flex-col justify-between gap-5 border-b border-slate-200 pb-8 sm:flex-row sm:items-end">
        <div className="min-w-0">{children}</div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-6xl px-4 sm:px-8 ${className}`}>{children}</div>;
}
