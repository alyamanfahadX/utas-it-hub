import { connection } from "next/server";
import { supabase, type Quiz, type Resource } from "@/lib/supabase";

export type ContentCounts = Record<string, { files: number; quizzes: number }>;
export type QuizWithCount = Quiz & { quiz_questions: { count: number }[] };

const PAGE = 1000; // Supabase returns at most this many rows per request.
async function approvedCodes(table: "resources" | "quizzes") {
  const codes: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data } = await supabase.from(table).select("course_code").eq("status", "approved").order("id").range(from, from + PAGE - 1);
    codes.push(...(data ?? []).map((r) => r.course_code as string));
    if (!data || data.length < PAGE) return codes;
  }
}

/** Published files and quizzes per course code. */
export async function getContentCounts(): Promise<ContentCounts> {
  await connection();
  const [files, quizzes] = await Promise.all([approvedCodes("resources"), approvedCodes("quizzes")]);
  const out: ContentCounts = {};
  for (const code of files) (out[code] ??= { files: 0, quizzes: 0 }).files++;
  for (const code of quizzes) (out[code] ??= { files: 0, quizzes: 0 }).quizzes++;
  return out;
}

const quizFields = "id,course_code,title,description,created_at,quiz_questions(count)";
const fileFields = "id,course_code,kind,title,description,file_path,file_name,file_size,submitted_by_name,created_at";
export type PublicFile = Pick<Resource, "id" | "course_code" | "kind" | "title" | "description" | "file_path" | "file_name" | "file_size" | "submitted_by_name" | "created_at">;
export type PublicQuiz = Pick<QuizWithCount, "id" | "course_code" | "title" | "description" | "created_at" | "quiz_questions">;

export async function getCourseContent(code: string) {
  await connection();
  const [files, quizzes] = await Promise.all([
    supabase.from("resources").select(fileFields).eq("course_code", code).eq("status", "approved")
      .order("position", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false }),
    supabase.from("quizzes").select(quizFields).eq("course_code", code).eq("status", "approved").order("created_at", { ascending: false }),
  ]);
  return { files: (files.data ?? []) as PublicFile[], quizzes: (quizzes.data ?? []) as PublicQuiz[] };
}

export async function getRecent(limit: number) {
  await connection();
  const [files, quizzes] = await Promise.all([
    supabase.from("resources").select(fileFields).eq("status", "approved").order("created_at", { ascending: false }).limit(limit),
    supabase.from("quizzes").select(quizFields).eq("status", "approved").order("created_at", { ascending: false }).limit(limit),
  ]);
  return [
    ...((files.data ?? []) as PublicFile[]).map((file) => ({ at: file.created_at, file, quiz: undefined })),
    ...((quizzes.data ?? []) as PublicQuiz[]).map((quiz) => ({ at: quiz.created_at, quiz, file: undefined })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
