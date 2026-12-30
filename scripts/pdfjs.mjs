// PDF.js draws a PDF inside the page for browsers that can't (src/components/PdfPreview.tsx).
//
// Its worker loads as a file of its own, and so do the decoders and fonts that only some PDFs need.
// The build copies them from the installed package, under its version, so browsers can keep them.
import { cpSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "../..");
const from = join(root, "node_modules/pdfjs-dist");
const outDir = join(root, "public/pdfjs");
// The legacy build also runs on phones that are a few years old. Must match the import in PdfPreview.tsx.
const files = { "legacy/build/pdf.worker.min.mjs": "pdf.worker.min.mjs", wasm: "wasm", cmaps: "cmaps", standard_fonts: "standard_fonts", iccs: "iccs", LICENSE: "LICENSE" };

/** Copies the files when they are not there yet, and returns their folder's address on the site. */
export function copyPdfjs() {
  const { version } = JSON.parse(readFileSync(join(from, "package.json"), "utf8"));
  const dir = join(outDir, version);
  // The licence goes last, so its presence means the copy was finished.
  if (!existsSync(join(dir, "LICENSE"))) {
    rmSync(outDir, { recursive: true, force: true });
    for (const [source, name] of Object.entries(files)) cpSync(join(from, source), join(dir, name), { recursive: true });
  }
  return `/pdfjs/${version}`;
}
