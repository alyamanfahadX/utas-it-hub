import { strFromU8, unzipSync } from "fflate";

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Pull the text runs (<a:t>, <w:t>, <t>) out of one Office XML part, one paragraph per line. */
function xmlText(xml: string, paragraph: RegExp, run: RegExp): string {
  return xml
    .split(paragraph)
    .map((p) => Array.from(p.matchAll(run), (m) => decode(m[1])).join(""))
    .filter((line) => line.trim())
    .join("\n");
}

const byNumber = (a: string, b: string) =>
  Number(a.match(/(\d+)\.xml$/)?.[1] ?? 0) - Number(b.match(/(\d+)\.xml$/)?.[1] ?? 0);

/** Extract plain text from a .pptx, .docx or .xlsx file. Returns null for other formats. */
export function officeText(bytes: Uint8Array, ext: string): string | null {
  const files = unzipSync(bytes, {
    filter: (f) => /^(ppt\/slides\/slide\d+|ppt\/notesSlides\/notesSlide\d+|word\/document|xl\/sharedStrings)\.xml$/.test(f.name),
  });
  const read = (name: string) => strFromU8(files[name]);

  if (ext === "pptx") {
    const slides = Object.keys(files).filter((n) => n.startsWith("ppt/slides/")).sort(byNumber);
    return slides
      .map((name, i) => {
        const notes = files[`ppt/notesSlides/notesSlide${name.match(/(\d+)\.xml$/)?.[1]}.xml`];
        const body = xmlText(read(name), /<\/a:p>/, /<a:t[^>]*>([^<]*)<\/a:t>/g);
        const extra = notes ? xmlText(strFromU8(notes), /<\/a:p>/, /<a:t[^>]*>([^<]*)<\/a:t>/g) : "";
        return `--- Slide ${i + 1} ---\n${body}${extra ? `\n(Notes) ${extra}` : ""}`;
      })
      .join("\n\n");
  }
  if (ext === "docx" && files["word/document.xml"]) {
    return xmlText(read("word/document.xml"), /<\/w:p>/, /<w:t[^>]*>([^<]*)<\/w:t>/g);
  }
  if (ext === "xlsx" && files["xl/sharedStrings.xml"]) {
    return xmlText(read("xl/sharedStrings.xml"), /<\/si>/, /<t[^>]*>([^<]*)<\/t>/g);
  }
  return null;
}
