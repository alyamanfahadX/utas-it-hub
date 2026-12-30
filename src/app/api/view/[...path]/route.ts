import { flip } from "@/lib/pdfBytes";
import { fileUrl } from "@/lib/supabase";

/** A published PDF in the form the file page reads (src/lib/pdfBytes.ts). Only the public bucket can be reached from here. */
export async function GET(_: Request, { params }: RouteContext<"/api/view/[...path]">) {
  const path = (await params).path.join("/");
  if (!/^[\w-]+(\/[\w-]+)*$/.test(path)) return new Response(null, { status: 404 });
  const file = await fetch(fileUrl(`${path}.pdf`), { cache: "no-store" }).catch(() => null);
  if (!file?.ok || !file.body) return new Response(null, { status: file && file.status < 500 ? 404 : 502 });
  // Passed on piece by piece, because a function may not hold back more than 4.5 MB.
  const body = file.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform: (piece, out) => out.enqueue(flip(piece)) }));
  // An hour, as long as the storage keeps its own copies, so a deleted file is gone here just as soon.
  return new Response(body, { headers: { "Content-Type": "text/plain", "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
