import Link from "next/link";
import type { ReactNode } from "react";
import { BackIcon } from "@/components/icons";

export default function PageHeader({ back, backLabel, children }: { back: string; backLabel: string; children: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-violet-700">
      <div className="hero-grid absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6">
        <Link href={back} className="inline-flex items-center gap-1.5 text-sm text-brand-100 hover:text-white">
          <BackIcon className="h-4 w-4" />{backLabel}
        </Link>
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}
