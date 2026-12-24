import type { Locale } from "@/lib/i18n";

// Arabic UI uses Latin digits everywhere, to match course codes and years.
const tag = (lang: Locale) => (lang === "ar" ? "ar-u-nu-latn" : "en");

export const formatDate = (iso: string, lang: Locale) =>
  new Intl.DateTimeFormat(tag(lang), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Muscat" }).format(new Date(iso));

export function formatSize(bytes: number | null, lang: Locale) {
  if (!bytes) return null;
  const mb = bytes / 1024 / 1024;
  const [value, unit] = mb >= 0.95 ? [mb, "megabyte"] : [bytes / 1024, "kilobyte"];
  return new Intl.NumberFormat(tag(lang), { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}

/** Keep a trailing numeral ("Project II") on the same line as the word before it. */
export const tidyName = (name: string) => name.replace(/ (I{1,3}|\(\w+\))$/, "\u00a0$1");
