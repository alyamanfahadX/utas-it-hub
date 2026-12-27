import { strFromU8, unzipSync } from "fflate";

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Pull the text runs (<a:t>, <w:t>) out of one Office XML part, one paragraph per line. */
function xmlText(xml: string, paragraph: RegExp, run: RegExp): string {
  return xml
    .split(paragraph)
    .map((p) => Array.from(p.matchAll(run), (m) => decode(m[1])).join(""))
    .filter((line) => line.trim())
    .join("\n");
}

/** The rows of every sheet, cells split by tabs. Text sits in a shared list or in the cell itself, depending on the program that wrote the file. */
function sheetText(files: Record<string, Uint8Array>): string {
  const texts = (xml: string) => Array.from(xml.replace(/<((?:\w+:)?rPh)\b[\s\S]*?<\/\1>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)</g), (m) => decode(m[1])).join("");
  const list = files["xl/sharedStrings.xml"];
  const shared = list ? Array.from(strFromU8(list).matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g), (m) => texts(m[1] ?? "")) : [];
  const sheets = Object.keys(files).filter((n) => n.startsWith("xl/worksheets/")).sort(byNumber).map((name) =>
    strFromU8(files[name]).split(/<\/(?:\w+:)?row>/).map((row) =>
      Array.from(row.matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g), ([, attributes = "", cell = ""]) => {
        if (/\st="inlineStr"/.test(attributes)) return texts(cell);
        const value = decode(cell.match(/<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</)?.[1] ?? "");
        return /\st="s"/.test(attributes) ? shared[Number(value)] ?? "" : value;
      }).join("\t").trimEnd()).filter((line) => line.trim()).join("\n")).filter(Boolean);
  return sheets.map((sheet, i) => (sheets.length > 1 ? `--- Sheet ${i + 1} ---\n${sheet}` : sheet)).join("\n\n");
}

const byNumber = (a: string, b: string) =>
  Number(a.match(/(\d+)\.xml$/)?.[1] ?? 0) - Number(b.match(/(\d+)\.xml$/)?.[1] ?? 0);

/** Extract plain text from a .pptx, .docx or .xlsx file. Returns null for other formats. */
export function officeText(bytes: Uint8Array, ext: string): string | null {
  const files = unzipSync(bytes, {
    filter: (f) => /^(ppt\/slides\/slide\d+|ppt\/notesSlides\/notesSlide\d+|word\/document|xl\/sharedStrings|xl\/worksheets\/sheet\d+)\.xml$/.test(f.name),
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
  if (ext === "xlsx") return sheetText(files) || null;
  return null;
}
