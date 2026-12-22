import Link from "next/link";
import type { ReactNode } from "react";

/** Title band of an inner page: where you came from, the title, and one optional action. */
export default function PageHead({ back, title, children, action }: {
  back?: { href: string; label: ReactNode }; title: ReactNode; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-wash">
      <div className="page flex flex-wrap items-end justify-between gap-x-10 gap-y-6 py-9 sm:py-12">
        <div className="min-w-0 max-w-3xl">
          {back && <Link href={back.href} className="link mb-2 inline-block text-sm">{back.label}</Link>}
          <h1 className="text-2xl [overflow-wrap:anywhere] sm:text-3xl">{title}</h1>
          {children && <div className="mt-2 text-soft">{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}
