import { extOf } from "@/lib/supabase";

/** File type tag: PDF, PPTX, DOCX… */
export function FileBadge({ path, className = "" }: { path: string; className?: string }) {
  return (
    <span dir="ltr" lang="en" className={`inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-ink/25 text-[0.9375rem] font-bold uppercase leading-none ${className}`}>
      {extOf(path).slice(0, 4)}
    </span>
  );
}
