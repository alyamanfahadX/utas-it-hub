import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabaseEnv";

/*
 * Anonymous usage counts for the team's Statistics tab (supabase/migrations/20261226000000_usage_stats.sql).
 * The browser keeps a random id and what it already counted today, so each number goes up once per device per day.
 * The database checks that too (20261228000000_answers_submissions_usage.sql); keeping it here saves the request.
 * Calls go straight to the database without the Supabase client, which most pages do not load.
 */
export type UsageEvent = "course_open" | "file_open" | "file_download" | "quiz_start" | "quiz_finish";
type Saved = { visitor: string; day: string; sent: string[] };

const KEY = "utas-it-hub:usage";
const TEAM_SESSION = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`; // where Supabase keeps a sign-in
let memory: Saved | undefined;

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Muscat" }).format(new Date());

function load(): Saved {
  let saved = memory;
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? saved; } catch { /* storage blocked: count this visit only */ }
  const day = today();
  if (saved?.day !== day) saved = { visitor: saved?.visitor ?? crypto.randomUUID(), day, sent: [] };
  return saved;
}
function save(next: Saved) {
  memory = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* same */ }
}

function counts() {
  if (process.env.COUNT_USAGE !== "yes" || process.env.NODE_ENV !== "production" || navigator.webdriver) return false;
  try { return localStorage.getItem(TEAM_SESSION) === null; } catch { return true; }
}

async function send(name: string, fn: string, args: Record<string, string>) {
  const saved = load();
  if (saved.sent.includes(name)) return;
  // Noted before the answer comes back, because the page may be gone by then. Taken back if it failed, to try again later.
  save({ ...saved, sent: [...saved.sent, name] });
  const ok = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST", keepalive: true,
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  }).then((r) => r.ok, () => false);
  if (!ok) { const now = load(); save({ ...now, sent: now.sent.filter((x) => x !== name) }); }
}

export function trackVisit() {
  if (!counts()) return;
  const saved = load();
  save(saved); // keeps a new visitor's id before it is sent
  void send("visit", "track_visit", { p_visitor: saved.visitor });
}

export function trackUsage(event: UsageEvent, item: string) {
  if (!counts()) return;
  trackVisit(); // a tab left open since yesterday is a new visit today
  void send(`${event}:${item}`, "track_usage", { p_event: event, p_item: item, p_visitor: load().visitor });
}
