import Link from "next/link";
import type { ReactNode } from "react";

/** Title block of an inner page: where you came from, the title, and one optional action. */
export default function PageHead({ back, title, children, action }: {
  back?: { href: string; label: ReactNode }; title: ReactNode; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="page pt-8 sm:pt-12">
      {back && <Link href={back.href} className="link text-sm">{back.label}</Link>}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-2xl [overflow-wrap:anywhere] sm:text-3xl">{title}</h1>
          {children && <div className="mt-2 text-soft">{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}
