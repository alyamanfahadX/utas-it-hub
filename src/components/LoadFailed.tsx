"use client";
import { useRouter } from "next/navigation";
import { use, useTransition } from "react";
import type { ContentCounts } from "@/lib/content";
import type { Dict } from "@/lib/i18n";

/** Said when the database could not be read, so a page never looks empty when it isn't. Tries the whole page again, unless told how. */
export default function LoadFailed({ t, desk = false, className = "", onRetry }: { t: Dict; desk?: boolean; className?: string; onRetry?: () => void }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${className}`}>
      <p className="font-medium">{t.loadFailed}</p>
      <button type="button" disabled={loading} onClick={onRetry ?? (() => start(() => router.refresh()))} className={`btn ${desk ? "btn-desk" : "btn-line"}`}>{loading ? t.loading : t.tryAgain}</button>
    </div>
  );
}

/** The same, for pages where only the ribbons on the notebooks come from the database. */
export function CountsFailed({ counts, t }: { counts: Promise<ContentCounts | null>; t: Dict }) {
  return use(counts) ? null : <LoadFailed t={t} desk className="page pt-9" />;
}
