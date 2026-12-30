/*
 * Download managers such as IDM take any response that looks like a PDF away from the browser and save it, so the page
 * shows nothing. The page therefore asks /api/view for the file: no .pdf in the address, no PDF type, and every byte
 * flipped so its start doesn't give it away either. The download buttons still link to the real file.
 */
export const flip = (bytes: Uint8Array) => bytes.map((b) => b ^ 255) as Uint8Array<ArrayBuffer>;

/** Address of a published PDF for loadPdf(). The path is the one in the resources table. */
export const viewUrl = (filePath: string) => `/api/view/${filePath.replace(/\.pdf$/i, "")}`;

export async function loadPdf(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`could not load the file: ${res.status}`);
  return flip(new Uint8Array(await res.arrayBuffer()));
}
