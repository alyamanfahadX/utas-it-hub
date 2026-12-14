import { extOf } from "@/lib/supabase";

const tone: Record<string, string> = {
  pdf: "bg-red-50 text-red-700",
  ppt: "bg-orange-50 text-orange-700",
  pptx: "bg-orange-50 text-orange-700",
  doc: "bg-blue-50 text-blue-700",
  docx: "bg-blue-50 text-blue-700",
  xls: "bg-green-50 text-green-700",
  xlsx: "bg-green-50 text-green-700",
};

/** Small monospace file-type tag (PDF, PPTX…). */
export function FileBadge({ path, size = "sm" }: { path: string; size?: "sm" | "lg" }) {
  const ext = extOf(path);
  const c = tone[ext] ?? "bg-slate-100 text-slate-600";
  const s = size === "lg" ? "w-16 py-2 text-sm" : "w-11 py-1 text-[10.5px]";
  return <span dir="ltr" className={`inline-block shrink-0 rounded-md text-center font-mono font-medium uppercase ${c} ${s}`}>{ext.slice(0, 4)}</span>;
}

export function QuizTag({ label }: { label: string }) {
  return <span dir="ltr" className="inline-block w-11 shrink-0 rounded-md bg-brand-50 py-1 text-center font-mono text-[10.5px] font-medium uppercase text-brand-700">{label}</span>;
}
