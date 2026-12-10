import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { createClient } from "@supabase/supabase-js";
import { officeText } from "@/lib/officeText";
import { extOf, fileUrl, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, type Resource } from "@/lib/supabase";

// Generating a quiz from a long file can take a minute or two.
export const maxDuration = 300;

// Opus gives the most accurate questions; set QUIZ_MODEL in Vercel to switch (for example claude-haiku-5-5).
const MODEL = process.env.QUIZ_MODEL || "claude-opus-5-5";
const MAX_PDF_BYTES = 24 * 1024 * 1024; // base64 must stay under the 32 MB request limit
const MAX_TEXT_CHARS = 400_000;

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "questions"],
  properties: {
    title: { type: "string", description: "Short quiz title in the requested language" },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "options", "correct_index", "explanation"],
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" }, description: "Exactly 4 options" },
          correct_index: { type: "integer", description: "0-based index of the correct option" },
          explanation: { type: "string", description: "One or two sentences on why the answer is correct" },
        },
      },
    },
  },
};

type Generated = {
  title: string;
  questions: { question: string; options: string[]; correct_index: number; explanation: string }[];
};

const fail = (code: string, status: number) => Response.json({ error: code }, { status });

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return fail("no_key", 503);

  // Only signed-in team members may spend AI credits.
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail("unauthorized", 401);
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: isTeam } = await db.rpc("is_team_member");
  if (isTeam !== true) return fail("unauthorized", 401);

  const body = (await request.json().catch(() => null)) as
    { resourceId?: string; count?: number; language?: string } | null;
  const count = Math.min(Math.max(Math.round(Number(body?.count) || 10), 3), 30);
  const language = body?.language === "en" ? "English" : body?.language === "ar" ? "Arabic" : null;
  if (!body?.resourceId) return fail("bad_request", 400);

  const { data: resource } = await db.from("resources").select("*").eq("id", body.resourceId).single<Resource>();
  if (!resource) return fail("not_found", 404);

  const fileRes = await fetch(fileUrl(resource.file_path));
  if (!fileRes.ok) return fail("download_failed", 502);
  const bytes = new Uint8Array(await fileRes.arrayBuffer());
  const ext = extOf(resource.file_name ?? resource.file_path);

  let source: BetaContentBlockParam;
  if (ext === "pdf") {
    if (bytes.byteLength > MAX_PDF_BYTES) return fail("too_large", 413);
    source = { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(bytes).toString("base64") } };
  } else if (["png", "jpg", "jpeg", "webp"].includes(ext)) {
    const media = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    source = { type: "image", source: { type: "base64", media_type: media, data: Buffer.from(bytes).toString("base64") } };
  } else {
    let text: string | null = null;
    try {
      text = ext === "txt" ? new TextDecoder().decode(bytes) : officeText(bytes, ext);
    } catch {
      text = null;
    }
    if (!text?.trim()) return fail("unsupported", 415);
    source = { type: "text", text: `<file name="${resource.file_name ?? resource.title}">\n${text.slice(0, MAX_TEXT_CHARS)}\n</file>` };
  }

  const prompt = `You write multiple-choice practice quizzes for university IT students at UTAS (Oman).
Course: ${resource.course_code}. File: "${resource.title}".

Write ${count} questions that test understanding of the most important ideas in this file, not trivia like slide numbers or names of the lecturer.
- Exactly 4 options per question, exactly one correct. Wrong options must be plausible to a student who skimmed the material.
- Spread the correct answer across positions A to D.
- Base every question only on the file's content.
- The explanation says briefly why the correct answer is right.
- Write the title, questions, options and explanations in ${language ?? "the same language as the file"}. Keep technical terms (like TCP, SQL, class) in English when that is how the course uses them.`;

  const client = new Anthropic();
  try {
    const message = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 32000,
        ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
        output_config: { effort: "medium", format: { type: "json_schema", schema } },
        messages: [{ role: "user", content: [source, { type: "text", text: prompt }] }],
      })
      .finalMessage();

    if (message.stop_reason === "refusal") return fail("refused", 422);
    if (message.stop_reason === "max_tokens") return fail("too_long", 422);
    const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const out = JSON.parse(text) as Generated;
    const questions = out.questions
      .map((q) => ({
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean).slice(0, 6),
        correct: q.correct_index,
        explanation: q.explanation.trim(),
      }))
      .filter((q) => q.question && q.options.length >= 2 && q.correct >= 0 && q.correct < q.options.length);
    if (questions.length === 0) return fail("empty", 422);
    return Response.json({ title: out.title.trim(), questions });
  } catch (err) {
    console.error("generate-quiz failed", err);
    if (err instanceof Anthropic.APIError && (err.status === 401 || err.status === 403)) return fail("bad_key", 503);
    if (err instanceof Anthropic.APIError && err.status === 400 && /credit|billing/i.test(err.message)) return fail("no_credit", 402);
    return fail("ai_failed", 502);
  }
}
