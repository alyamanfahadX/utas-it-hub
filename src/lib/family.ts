/** Subject families, read from the course code prefix. They only pick a notebook's cover colour. */
export type Family = "software" | "data" | "security" | "systems" | "business" | "math" | "general";

// Cover colours live in globals.css under [data-fam].
export const families: { key: Family; label: string; match: RegExp }[] = [
  { key: "software", label: "Software & Web", match: /^(CSPG|CSSE|CSWD)/ },
  { key: "data", label: "Data & AI", match: /^(CSDB|CSDS)/ },
  { key: "security", label: "Security", match: /^CSSY/ },
  { key: "systems", label: "Networks & Systems", match: /^(CSCN|CSNW|CSOP|CSCM)/ },
  { key: "business", label: "Information Systems & Business", match: /^(CSIS|BS)/ },
  { key: "math", label: "Math & Statistics", match: /^(MATH|STAT)/ },
  { key: "general", label: "Skills & Projects", match: /./ },
];

export const familyOf = (code: string): Family => families.find((f) => f.match.test(code))?.key ?? "general";
