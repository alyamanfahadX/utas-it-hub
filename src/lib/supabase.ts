import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabaseEnv";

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
  created_at: string;
};
/** What quiz_answers() gives back: a question together with its answer. */
export type AnsweredQuestion = { id: string; position: number; question: string; options: string[]; correct_index: number; explanation: string | null };
/** A question as the page gets it. The answer is filled in once it is due (src/lib/quizAnswers.ts). */
export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  /** The options refer to each other ("all of the above"), so they keep the written order. */
  fixed_order: boolean;
  correct_index?: number;
  explanation?: string | null;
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

/** Files waiting for review, and those the quiz writer reads once, are private. Published files are public. */
export const bucketOf = (path: string) => (/^(inbox|ai-temp)\//.test(path) ? "submissions" : "resources");

export const fileUrl = (path: string) =>
  supabase.storage.from("resources").getPublicUrl(path).data.publicUrl;

export const kinds: ResourceKind[] = ["slides", "summary", "questions"];
