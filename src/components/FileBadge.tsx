import { extOf } from "@/lib/supabase";

const page = "relative inline-flex h-12 w-10 shrink-0 items-end justify-center pb-1.5 text-[0.6875rem] font-bold leading-none";

/** File type as a page with a folded corner: PDF, PPTX, DOCX… */
export function FileBadge({ path }: { path: string }) {
  return (
    <span dir="ltr" lang="en" className={`${page} uppercase`}>
      <svg viewBox="0 0 40 48" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" className="absolute inset-0" aria-hidden>
        <path d="M25 1.5H5.5a4 4 0 0 0-4 4v37a4 4 0 0 0 4 4h29a4 4 0 0 0 4-4V15z" fill="#fff" /><path d="M25 1.5V11a4 4 0 0 0 4 4h9.5" />
      </svg>
      <span className="relative">{extOf(path).slice(0, 4)}</span>
    </span>
  );
}

/** A quiz next to files: the same page, filled in. */
export function QuizBadge({ label }: { label: string }) {
  return (
    <span lang="en" className={`${page} text-white`}>
      <svg viewBox="0 0 40 48" className="absolute inset-0" aria-hidden>
        <rect x=".6" y=".6" width="38.8" height="46.8" rx="4.5" className="fill-ink" />
        <circle cx="20" cy="17" r="7.5" fill="none" stroke="#fff" strokeWidth="1.75" /><path d="m16.7 17.2 2.4 2.4 4.4-4.8" fill="none" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="relative">{label}</span>
    </span>
  );
}
