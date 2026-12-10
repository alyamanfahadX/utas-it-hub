import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { createClient } from "@supabase/supabase-js";
import { extractImages, extractText, getDocumentProxy } from "unpdf";
import { officeText } from "@/lib/officeText";
import { extOf, fileUrl, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, type Resource } from "@/lib/supabase";

// Generating a quiz from a long file can take a minute or two.
export const maxDuration = 300;

// Provider: DeepSeek when DEEPSEEK_API_KEY is set, otherwise Claude (ANTHROPIC_API_KEY).
// QUIZ_MODEL overrides the model (for example claude-haiku-5-5 or deepseek-flash).
const USE_DEEPSEEK = Boolean(process.env.DEEPSEEK_API_KEY);
const MODEL = process.env.QUIZ_MODEL || (USE_DEEPSEEK ? "deepseek-v4-pro" : "claude-opus-5-5");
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
  if (!USE_DEEPSEEK && !process.env.ANTHROPIC_API_KEY) return fail("no_key", 503);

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

  const isImage = ["png", "jpg", "jpeg", "webp"].includes(ext);
  const media = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  let text: string | null = null;
  let pageImages: string[] = [];
  if (!isImage && !(ext === "pdf" && !USE_DEEPSEEK)) {
    try {
      if (ext === "pdf") text = (await extractText(bytes.slice(), { mergePages: true })).text;
      else text = ext === "txt" ? new TextDecoder().decode(bytes) : officeText(bytes, ext);
    } catch {
      text = null;
    }
    // A scanned PDF has (almost) no text: send its page images to DeepSeek instead.
    if (ext === "pdf" && (text?.replace(/\s/g, "").length ?? 0) < 200) {
      pageImages = await scannedPages(bytes.slice());
      if (pageImages.length) text = null;
    }
    if (!text?.trim() && !pageImages.length) return fail(ext === "pdf" ? "scanned_pdf" : "unsupported", 415);
    if (text) text = `<file name="${resource.file_name ?? resource.title}">\n${text.slice(0, MAX_TEXT_CHARS)}\n</file>`;
  }
  if (ext === "pdf" && !USE_DEEPSEEK && bytes.byteLength > MAX_PDF_BYTES) return fail("too_large", 413);
  const b64 = () => Buffer.from(bytes).toString("base64");

  const prompt = `You write multiple-choice practice quizzes for university IT students at UTAS (Oman).
Course: ${resource.course_code}. File: "${resource.title}".

Write ${count} questions that test understanding of the most important ideas in this file, not trivia like slide numbers or names of the lecturer.
- Exactly 4 options per question, exactly one correct. Wrong options must be plausible to a student who skimmed the material.
- Spread the correct answer across positions A to D.
- Base every question only on the file's content.
- The explanation says briefly why the correct answer is right.
- Write the title, questions, options and explanations in ${language ?? "the same language as the file"}. Keep technical terms (like TCP, SQL, class) in English when that is how the course uses them.`;

  try {
    let raw: string;
    if (USE_DEEPSEEK) {
      raw = await askDeepSeek(prompt, text, isImage ? [`data:${media};base64,${b64()}`] : pageImages);
    } else {
      const source: BetaContentBlockParam = isImage
        ? { type: "image", source: { type: "base64", media_type: media, data: b64() } }
        : ext === "pdf"
          ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64() } }
          : { type: "text", text: text! };
      raw = await askClaude(prompt, source);
    }
    const out = JSON.parse(raw) as Generated;
    const questions = (Array.isArray(out?.questions) ? out.questions : [])
      .map((q) => ({
        question: String(q?.question ?? "").trim(),
        options: (Array.isArray(q?.options) ? q.options : []).map((o) => String(o).trim()).slice(0, 6),
        correct: Number(q?.correct_index),
        explanation: String(q?.explanation ?? "").trim(),
      }))
      .filter((q) => q.question && q.options.filter(Boolean).length >= 2 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length);
    if (questions.length === 0) return fail("empty", 422);
    return Response.json({ title: String(out?.title ?? "").trim(), questions });
  } catch (err) {
    console.error("generate-quiz failed", err);
    if (err instanceof AiError) return fail(err.code, err.code === "no_credit" ? 402 : err.code === "bad_key" ? 503 : 422);
    if (err instanceof Anthropic.APIError && (err.status === 401 || err.status === 403)) return fail("bad_key", 503);
    if (err instanceof Anthropic.APIError && err.status === 400 && /credit|billing/i.test(err.message)) return fail("no_credit", 402);
    return fail("ai_failed", 502);
  }
}

const MAX_SCAN_PAGES = 20;
const MAX_SCAN_BYTES = 15 * 1024 * 1024;

/** The largest image on each of the first pages of a scanned PDF, as PNG data URLs. */
async function scannedPages(bytes: Uint8Array): Promise<string[]> {
  try {
    const pdf = await getDocumentProxy(bytes);
    const urls: string[] = [];
    let total = 0;
    for (let page = 1; page <= Math.min(pdf.numPages, MAX_SCAN_PAGES); page++) {
      const images = await extractImages(pdf, page, { format: "png" });
      const largest = images.sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!largest || largest.width * largest.height < 200 * 200) continue;
      const url = `data:image/png;base64,${Buffer.from(largest.data).toString("base64")}`;
      if (total + url.length > MAX_SCAN_BYTES) break;
      total += url.length;
      urls.push(url);
    }
    return urls;
  } catch (err) {
    console.error("scanned pdf images failed", err);
    return [];
  }
}

class AiError extends Error {
  constructor(public code: string) { super(code); }
}

async function askClaude(prompt: string, source: BetaContentBlockParam): Promise<string> {
  const client = new Anthropic();
  const message = await client.beta.messages
    .stream({
      model: MODEL,
      max_tokens: 32000,
      ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content: [source, { type: "text", text: prompt }] }],
    })
    .finalMessage();
  if (message.stop_reason === "refusal") throw new AiError("refused");
  if (message.stop_reason === "max_tokens") throw new AiError("too_long");
  return message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
}

// DeepSeek uses the OpenAI chat format: https://api-docs.deepseek.com/api/create-chat-completion
async function askDeepSeek(prompt: string, text: string | null, imageDataUrls: string[]): Promise<string> {
  const jsonRule = `Reply with JSON only, in this shape:
{"title": string, "questions": [{"question": string, "options": [4 strings], "correct_index": 0-3, "explanation": string}]}`;
  const content = [
    ...imageDataUrls.map((url) => ({ type: "image_url", image_url: { url, detail: "high" } })),
    { type: "text", text: `${text ?? ""}\n\n${prompt}\n\n${jsonRule}` },
  ];
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
      max_tokens: 32000,
      stream: false,
    }),
  });
  if (res.status === 401 || res.status === 403) throw new AiError("bad_key");
  if (res.status === 402) throw new AiError("no_credit");
  if (!res.ok) {
    console.error("deepseek error", res.status, await res.text().catch(() => ""));
    throw new AiError("ai_failed");
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
  const choice = data.choices?.[0];
  if (choice?.finish_reason === "length") throw new AiError("too_long");
  if (!choice?.message?.content?.trim()) throw new AiError("ai_failed");
  return choice.message.content;
}
