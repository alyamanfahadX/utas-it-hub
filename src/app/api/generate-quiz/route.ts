import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { createClient } from "@supabase/supabase-js";
import { extractImages, extractText, getDocumentProxy } from "unpdf";
import { officeText } from "@/lib/officeText";
import { bucketOf, extOf } from "@/lib/supabase";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabaseEnv";

// Generating a quiz from a long file can take a minute or two.
export const maxDuration = 300;

// Provider: DeepSeek when DEEPSEEK_API_KEY is set, otherwise Claude (ANTHROPIC_API_KEY).
// QUIZ_MODEL overrides the model (for example claude-haiku-5-5 or deepseek-flash).
const USE_DEEPSEEK = Boolean(process.env.DEEPSEEK_API_KEY);
const MODEL = process.env.QUIZ_MODEL || (USE_DEEPSEEK ? "deepseek-flash" : "claude-opus-5-5");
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
    { resourceId?: string; uploadPath?: string; fileName?: string; course?: string; count?: number; language?: string } | null;
  const count = Math.min(Math.max(Math.round(Number(body?.count) || 10), 3), 30);
  const language = body?.language === "en" ? "English" : body?.language === "ar" ? "Arabic" : null;

  // The source is either a file already on the site, or a file the team member just
  // uploaded from their device into the temporary ai-temp/ folder (deleted below).
  let source: { courseCode: string; title: string; fileName: string; path: string };
  const tempPath = body?.uploadPath && /^ai-temp\/[0-9a-f-]{36}\.[a-z0-9]{1,5}$/.test(body.uploadPath) ? body.uploadPath : null;
  if (tempPath) {
    const fileName = String(body?.fileName ?? "").slice(0, 200) || tempPath;
    source = { courseCode: String(body?.course ?? "").slice(0, 20), title: fileName.replace(/\.[^.]+$/, ""), fileName, path: tempPath };
  } else if (body?.resourceId) {
    const { data: resource } = await db.from("resources").select("course_code,title,file_name,file_path").eq("id", body.resourceId).single();
    if (!resource) return fail("not_found", 404);
    source = { courseCode: resource.course_code, title: resource.title, fileName: resource.file_name ?? resource.title, path: resource.file_path };
  } else {
    return fail("bad_request", 400);
  }

  // Read as the team member, since a file waiting for review is private. A temporary file goes once all of it is here.
  const bucket = db.storage.from(bucketOf(source.path));
  const { data: file } = await bucket.download(source.path);
  const bytes = file && new Uint8Array(await file.arrayBuffer());
  if (tempPath) await bucket.remove([tempPath]);
  if (!bytes) return fail("download_failed", 502);
  const ext = extOf(source.fileName.includes(".") ? source.fileName : source.path);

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
    if (text) text = `<file name="${source.fileName}">\n${text.slice(0, MAX_TEXT_CHARS)}\n</file>`;
  }
  if (ext === "pdf" && !USE_DEEPSEEK && bytes.byteLength > MAX_PDF_BYTES) return fail("too_large", 413);
  const b64 = () => Buffer.from(bytes).toString("base64");

  const applied = Math.max(1, Math.round(count * 0.3));
  const prompt = `You write multiple-choice practice quizzes for university IT students at UTAS (Oman).
Course: ${source.courseCode}. File: "${source.title}".

Write ${count} questions that check whether a student understood this file, the way a good lecturer would write an exam.

Coverage and order
- Cover the file's main topics in the order the file presents them, so the quiz reads like the chapter from start to end. Never come back to an earlier topic at the end.
- Where the file lists types or stages (for example kinds of systems), follow the file's order.
- Skip trivia such as slide numbers, dates or the lecturer's name.

Question types
- About ${applied} of the questions are applied: a short realistic situation (a program, a system, a user doing something) and the student picks the concept, cause or result. Example: "A program waits for data from the disk, and the CPU immediately starts running another program in memory. Which concept is this?" The rest test definitions, purposes, differences and relationships.

Options (most important)
- Exactly 4 options, exactly one correct.
- All 4 options have about the same length and the same grammatical form. The correct option must NOT be the longest or the most detailed one; in at most a quarter of the questions may it be the longest.
- Every wrong option is a real concept or a common misconception from the same topic, believable to a student who only skimmed. Never use joke options, obviously unrelated items, or options that do not fit the category asked about.
- Avoid "all of the above" and "none of the above".
- Spread the correct answer evenly across A, B, C and D.

Accuracy
- Base every question only on the file, and state facts with the same precision and qualifiers as the file (for example, what holds for hard real-time systems does not automatically hold for soft real-time systems; multiprocessors share memory, IPC is between processes).
- The explanation gives one or two precise sentences on why the correct answer is right, and when useful why the closest wrong option is wrong.

Language
- Write the title, questions, options and explanations in ${language ?? "the same language as the file"}. Keep technical terms (like TCP, SQL, process) in English when that is how the course uses them.`;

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
    let out = JSON.parse(raw) as Generated;
    if (longestIsCorrectShare(out) > 0.35) {
      const fix = `Here is a draft quiz as JSON. In too many questions the correct option is the longest one, so students can guess it.
Rewrite the options so all 4 options in each question have about the same length and level of detail: shorten the correct option or make the wrong options as specific and believable as the correct one.
Keep every question, its meaning, which option is correct, the order and the language. Fix any factual imprecision you notice. Reply with the full quiz as JSON in the same shape.`;
      try {
        const revised = JSON.parse(
          USE_DEEPSEEK ? await askDeepSeek(fix, JSON.stringify(out), []) : await askClaude(fix, { type: "text", text: JSON.stringify(out) }),
        ) as Generated;
        if (Array.isArray(revised?.questions) && revised.questions.length >= out.questions.length * 0.8) out = revised;
      } catch (err) {
        console.error("quiz revision failed, keeping the first draft", err);
      }
    }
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

/** Share of questions whose correct option is strictly the longest one. */
function longestIsCorrectShare(quiz: Generated): number {
  const qs = Array.isArray(quiz?.questions) ? quiz.questions : [];
  if (!qs.length) return 0;
  const hits = qs.filter((q) => {
    const lens = (Array.isArray(q?.options) ? q.options : []).map((o) => String(o).length);
    const right = lens[q?.correct_index] ?? 0;
    return lens.every((l, i) => i === q.correct_index || l < right);
  }).length;
  return hits / qs.length;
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
