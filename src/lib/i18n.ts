export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";
export const isLocale = (v: string): v is Locale =>
  (locales as readonly string[]).includes(v);

const dict = {
  ar: {
    siteName: "UTAS IT Hub",
    tagline: "كل ملخصات وسلايدات وأسئلة تخصص تقنية المعلومات في مكان واحد",
    searchPlaceholder: "ابحث باسم المادة أو كودها، مثلاً CSPG1205",
    tracks: "المسارات",
    commonYear: "السنة المشتركة",
    year: "السنة",
    semester: "الفصل",
    courses: "مادة",
    noResults: "ما في نتائج",
    prerequisites: "المتطلبات السابقة",
    none: "لا يوجد",
    slides: "السلايدات",
    summaries: "الملخصات",
    questions: "الأسئلة",
    empty: "ما في ملفات بعد. قريباً بإذن الله.",
    contribute: "ساهم بملف",
    switchLang: "English",
    back: "الرئيسية",
    footer: "جهد طلابي بالتعاون مع قسم تقنية المعلومات",
  },
  en: {
    siteName: "UTAS IT Hub",
    tagline: "All IT summaries, slides and questions in one place",
    searchPlaceholder: "Search by course name or code, e.g. CSPG1205",
    tracks: "Tracks",
    commonYear: "Common year",
    year: "Year",
    semester: "Semester",
    courses: "courses",
    noResults: "No results",
    prerequisites: "Prerequisites",
    none: "None",
    slides: "Slides",
    summaries: "Summaries",
    questions: "Questions",
    empty: "No files yet. Coming soon.",
    contribute: "Contribute a file",
    switchLang: "العربية",
    back: "Home",
    footer: "A student initiative with the IT Department",
  },
};
export type Dict = (typeof dict)["ar"];
export const getDict = (l: Locale): Dict => dict[l];
