import { extOf } from "@/lib/supabase";

const colors: Record<string, string> = {
  pdf: "bg-red-50 text-red-600 ring-red-100",
  ppt: "bg-orange-50 text-orange-600 ring-orange-100",
  pptx: "bg-orange-50 text-orange-600 ring-orange-100",
  doc: "bg-blue-50 text-blue-600 ring-blue-100",
  docx: "bg-blue-50 text-blue-600 ring-blue-100",
  xls: "bg-green-50 text-green-700 ring-green-100",
  xlsx: "bg-green-50 text-green-700 ring-green-100",
  png: "bg-purple-50 text-purple-600 ring-purple-100",
  jpg: "bg-purple-50 text-purple-600 ring-purple-100",
  jpeg: "bg-purple-50 text-purple-600 ring-purple-100",
  webp: "bg-purple-50 text-purple-600 ring-purple-100",
};

export function FileBadge({ path, size = "sm" }: { path: string; size?: "sm" | "lg" }) {
  const ext = extOf(path);
  const c = colors[ext] ?? "bg-slate-100 text-slate-600 ring-slate-200";
  const s = size === "lg" ? "px-4 py-2 text-base" : "px-2 py-0.5 text-[11px]";
  return <span dir="ltr" className={`inline-block rounded-md font-bold uppercase ring-1 ${c} ${s}`}>{ext}</span>;
}
