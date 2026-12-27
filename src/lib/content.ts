import { connection } from "next/server";
import { signOf } from "@/lib/quizSign";
import { supabase, type Quiz, type Resource } from "@/lib/supabase";

/* Everything here gives null when the database could not be read, so a page can say so instead of looking empty. */

export type ContentCounts = Record<string, { files: number; quizzes: number }>;

const PAGE = 1000; // Supabase returns at most this many rows per request.
async function approvedCodes(table: "resources" | "quizzes") {
  const codes: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select("course_code").eq("status", "approved").order("id").range(from, from + PAGE - 1);
    if (error) return failed(table, error);
    codes.push(...data.map((r) => r.course_code as string));
    if (data.length < PAGE) return codes;
  }
}
function failed(what: string, error: { message: string }) {
  console.error(`could not load ${what}:`, error.message);
  return null;
}

/** Published files and quizzes per course code. */
export async function getContentCounts(): Promise<ContentCounts | null> {
  await connection();
  const [files, quizzes] = await Promise.all([approvedCodes("resources"), approvedCodes("quizzes")]);
  if (!files || !quizzes) return null;
  const out: ContentCounts = {};
  for (const code of files) (out[code] ??= { files: 0, quizzes: 0 }).files++;
  for (const code of quizzes) (out[code] ??= { files: 0, quizzes: 0 }).quizzes++;
  return out;
}

const quizFields = "id,course_code,title,description,created_at";
const fileFields = "id,course_code,kind,title,description,file_path,file_name,file_size,submitted_by_name,created_at";
export type PublicFile = Pick<Resource, "id" | "course_code" | "kind" | "title" | "description" | "file_path" | "file_name" | "file_size" | "submitted_by_name" | "created_at">;
type QuizFields = Pick<Quiz, "id" | "course_code" | "title" | "description" | "created_at">;
/** `total` is its number of questions. */
export type PublicQuiz = QuizFields & { total: number };

export async function getCourseContent(code: string) {
  await connection();
  const [files, quizzes] = await Promise.all([
    supabase.from("resources").select(fileFields).eq("course_code", code).eq("status", "approved")
      .order("position", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false }),
    supabase.from("quizzes").select(`${quizFields},quiz_questions(id,options)`).eq("course_code", code).eq("status", "approved")
      .order("created_at", { ascending: false }).order("position", { referencedTable: "quiz_questions" }),
  ]);
  const error = files.error ?? quizzes.error;
  if (error) return failed(code, error);
  return {
    files: files.data as PublicFile[],
    quizzes: (quizzes.data as (QuizFields & { quiz_questions: { id: string; options: string[] }[] })[])
      .map(({ quiz_questions, ...quiz }) => ({ ...quiz, total: quiz_questions.length, sign: signOf(quiz_questions) })),
  };
}

export async function getRecent(limit: number) {
  await connection();
  const [files, quizzes] = await Promise.all([
    supabase.from("resources").select(fileFields).eq("status", "approved").order("created_at", { ascending: false }).limit(limit),
    supabase.from("quizzes").select(`${quizFields},quiz_questions(id)`).eq("status", "approved").order("created_at", { ascending: false }).limit(limit),
  ]);
  const error = files.error ?? quizzes.error;
  if (error) return failed("recent files", error);
  return [
    ...(files.data as PublicFile[]).map((file) => ({ at: file.created_at, file, quiz: undefined })),
    ...(quizzes.data as (QuizFields & { quiz_questions: { id: string }[] })[])
      .map(({ quiz_questions, ...q }) => ({ at: q.created_at, quiz: { ...q, total: quiz_questions.length } as PublicQuiz, file: undefined })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
