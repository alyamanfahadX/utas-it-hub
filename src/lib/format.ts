import type { Dict, Locale } from "@/lib/i18n";

// Arabic UI uses Latin digits everywhere, to match course codes and years.
const tag = (lang: Locale) => (lang === "ar" ? "ar-u-nu-latn" : "en");

export const formatDate = (iso: string, lang: Locale) =>
  new Intl.DateTimeFormat(tag(lang), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Muscat" }).format(new Date(iso));

/** Short form for charts: "14 ديسمبر", or a range when the two days differ. Takes plain dates (2026-12-14). */
export function formatDays(first: string, last: string, lang: Locale) {
  const f = new Intl.DateTimeFormat(tag(lang), { day: "numeric", month: "short", timeZone: "UTC" });
  return first === last ? f.format(new Date(first)) : f.formatRange(new Date(first), new Date(last));
}

export const formatNumber = (n: number, lang: Locale) => new Intl.NumberFormat(tag(lang)).format(n);

export function formatSize(bytes: number | null, lang: Locale) {
  if (!bytes) return null;
  const mb = bytes / 1024 / 1024;
  const [value, unit] = mb >= 0.95 ? [mb, "megabyte"] : [bytes / 1024, "kilobyte"];
  return new Intl.NumberFormat(tag(lang), { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}

/** "by Alyaman Al-Abri", or null for a file without a name. The marks keep a name in the other script in order, and it stays on one line. */
export const uploadedBy = (name: string | null, t: Dict) => (name ? t.uploadedBy.replace("{name}", () => `\u2068${name}\u2069`).replaceAll(" ", "\u00a0") : null);

/** Keep a trailing numeral ("Project II") on the same line as the word before it. */
export const tidyName = (name: string) => name.replace(/ (I{1,3}|\(\w+\))$/, "\u00a0$1");
