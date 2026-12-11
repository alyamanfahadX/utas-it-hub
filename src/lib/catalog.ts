import raw from "@/data/courses.json";

type Row = {
  code: string; title_en: string; title_ar: string; year: number;
  level: string; semester: number | string; track: string;
  category: string; prerequisites: string;
};

export type TrackIcon = "book" | "code" | "database" | "shield" | "brain" | "network";
export type Track = {
  slug: string; en: string; ar: string; source: string;
  icon: TrackIcon; color: string; descAr: string; descEn: string;
};

// Add new majors/tracks here; the rest of the site follows.
export const tracks: Track[] = [
  { slug: "common", en: "Common Year", ar: "السنة المشتركة", source: "Common", icon: "book", color: "from-sky-500 to-blue-600",
    descAr: "أساسيات الحوسبة والبرمجة والشبكات لكل طلاب IT", descEn: "Computing, programming and networking foundations" },
  { slug: "software-engineering", en: "Software Engineering", ar: "هندسة البرمجيات", source: "Software Engineering", icon: "code", color: "from-indigo-500 to-violet-600",
    descAr: "تصميم وبناء واختبار البرمجيات وتطبيقات الويب والجوال", descEn: "Design, build and test software, web and mobile apps" },
  { slug: "information-systems", en: "Information Systems", ar: "نظم المعلومات", source: "Information Systems", icon: "database", color: "from-emerald-500 to-teal-600",
    descAr: "قواعد البيانات وأنظمة المؤسسات وتحليل الأعمال", descEn: "Databases, enterprise systems and business analysis" },
  { slug: "cyber-security", en: "Cyber & Information Security", ar: "الأمن السيبراني", source: "Cyber & Information Security", icon: "shield", color: "from-rose-500 to-red-600",
    descAr: "التشفير والاختراق الأخلاقي والتحقيق الجنائي الرقمي", descEn: "Cryptography, ethical hacking and digital forensics" },
  { slug: "data-science-ai", en: "Data Science & AI", ar: "علم البيانات والذكاء الاصطناعي", source: "Data Science & AI", icon: "brain", color: "from-amber-500 to-orange-600",
    descAr: "تعلم الآلة والتعلم العميق والبيانات الضخمة", descEn: "Machine learning, deep learning and big data" },
  { slug: "network-computing", en: "Network Computing", ar: "حوسبة الشبكات", source: "Network Computing", icon: "network", color: "from-cyan-500 to-sky-600",
    descAr: "التوجيه والتحويل وإنترنت الأشياء", descEn: "Routing, switching and the Internet of Things" },
];

export type Course = {
  code: string; en: string; ar: string; category: string;
  prerequisites: string[];
  offerings: { track: string; year: number; semester: number | null }[];
};

const rows = raw as Row[];
const map = new Map<string, Course>();
for (const r of rows) {
  const slug = tracks.find((t) => t.source === r.track)!.slug;
  let c = map.get(r.code);
  if (!c) {
    c = {
      code: r.code, en: r.title_en, ar: r.title_ar, category: r.category,
      prerequisites: r.prerequisites === "-" ? [] : r.prerequisites.split(/;\s*/),
      offerings: [],
    };
    map.set(r.code, c);
  }
  c.offerings.push({ track: slug, year: r.year, semester: typeof r.semester === "number" ? r.semester : null });
}
export const courses = [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
export const getCourse = (code: string) => map.get(code.toUpperCase());
export const getTrack = (slug: string) => tracks.find((t) => t.slug === slug);

export function coursesByYear(trackSlug: string) {
  const out = new Map<number, Map<number | null, Course[]>>();
  for (const c of courses)
    for (const o of c.offerings)
      if (o.track === trackSlug) {
        const y = out.get(o.year) ?? new Map();
        y.set(o.semester, [...(y.get(o.semester) ?? []), c]);
        out.set(o.year, y);
      }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}
// Browsing is by year of study first, then major.
export const levels: Record<number, string> = { 1: "Diploma", 2: "Diploma", 3: "Advanced Diploma", 4: "Bachelor (B.Tech)" };
export const years = [...new Set(courses.flatMap((c) => c.offerings.map((o) => o.year)))].sort((a, b) => a - b);

/** Majors that have courses in this year, in the order of `tracks`. */
export const tracksForYear = (year: number) =>
  tracks.filter((t) => courses.some((c) => c.offerings.some((o) => o.year === year && o.track === t.slug)));

/** Courses of one year (and major), grouped by semester. */
export function coursesBySemester(year: number, trackSlug: string) {
  const out = new Map<number | null, Course[]>();
  for (const c of courses)
    for (const o of c.offerings)
      if (o.year === year && o.track === trackSlug) out.set(o.semester, [...(out.get(o.semester) ?? []), c]);
  return [...out.entries()].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
}

export const majors = tracks.filter((t) => t.slug !== "common");

/** Link to where a course is listed: its first year/major. */
export const courseHome = (c: Course, lang: string) => {
  const o = c.offerings[0];
  return tracksForYear(o.year).length > 1 ? `/${lang}/year/${o.year}/${o.track}` : `/${lang}/year/${o.year}`;
};

export const trackCount = (slug: string) =>
  courses.filter((c) => c.offerings.some((o) => o.track === slug)).length;
