import { createClient } from "@supabase/supabase-js";

// The publishable key is public by design; access is enforced by row level security.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://srulauhnciwupdxysjnv.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_C1ELkn4lQaw_Lf6oPAWVGQ_r4HLJmfh";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export type ResourceKind = "slides" | "summary" | "questions";
export type Resource = {
  id: string;
  course_code: string;
  kind: ResourceKind;
  title: string;
  description: string | null;
  file_path: string;
  file_size: number | null;
  status: "pending" | "approved" | "rejected";
  submitted_by_name: string | null;
  submitted_by_email: string | null;
  mime_type: string | null;
  file_name: string | null;
  /** Place inside its course section, set by the team. Null until someone reorders the section. */
  position: number | null;
  created_at: string;
};

export type Quiz = {
  id: string;
  course_code: string;
  title: string;
  description: string | null;
  status: "pending" | "approved" | "rejected";
  submitted_by_name: string | null;
  submitted_by_email: string | null;
  created_at: string;
};
export type QuizQuestion = {
  id: string;
  quiz_id: string;
  position: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
};

export const reportReasons = ["wrong_answer", "unclear", "typo", "other"] as const;
export type ReportReason = (typeof reportReasons)[number];

// Extension -> mime type for every format the bucket accepts.
export const acceptedTypes: Record<string, string> = {
  pdf: "application/pdf",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  txt: "text/plain",
  zip: "application/zip",
};
export const acceptAttr = Object.keys(acceptedTypes).map((e) => `.${e}`).join(",");
export const MAX_FILE_BYTES = 100 * 1024 * 1024;

export const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export type FileFamily = "pdf" | "office" | "image" | "other";
export function fileFamily(pathOrName: string): FileFamily {
  const e = extOf(pathOrName);
  if (e === "pdf") return "pdf";
  if (["ppt", "pptx", "doc", "docx", "xls", "xlsx"].includes(e)) return "office";
  if (["png", "jpg", "jpeg", "webp"].includes(e)) return "image";
  return "other";
}
export const officeViewer = (url: string) =>
  `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;

export const fileUrl = (path: string) =>
  supabase.storage.from("resources").getPublicUrl(path).data.publicUrl;

export const kinds: ResourceKind[] = ["slides", "summary", "questions"];
