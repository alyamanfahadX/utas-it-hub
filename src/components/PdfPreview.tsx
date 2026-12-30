"use client";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/lib/i18n";
import { loadPdf } from "@/lib/pdfBytes";

const FILES = process.env.PDFJS_FILES;
const MIN_WIDTH = 1600; // pixels across a drawn page, so small print stays sharp when a phone zooms in
const MAX_PIXELS = 12_000_000; // iPhones draw nothing on a canvas much larger than this

/**
 * Whether an <iframe> shows a PDF here. Without a viewer of its own the browser downloads the file instead: Chrome on
 * Android, the browsers inside WhatsApp and Instagram, and computers set to download PDFs. iPhones and iPads show the first page only.
 */
function hasViewer() {
  const iOS = navigator.vendor.startsWith("Apple") && navigator.maxTouchPoints > 1;
  return navigator.pdfViewerEnabled === true && !iOS && matchMedia("(pointer: fine)").matches;
}
const never = () => () => {};

type Shown = { url: string; title: string; t: Dict; onFail: () => void };

/** A PDF inside the page: in the browser's own viewer where it has one, and drawn by us everywhere else. `url` comes from viewUrl(). */
export default function PdfPreview({ url, title, t }: Omit<Shown, "onFail">) {
  const viewer = useSyncExternalStore(never, hasViewer, () => null); // not known on the server
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  if (failed) return (
    <div role="alert" className="flex flex-col items-start gap-5 rounded-lg bg-white p-7 text-ink sm:p-10">
      <p>{t.previewFailed}</p>
      <button type="button" className="btn btn-line" onClick={() => setFailed(false)}>{t.tryAgain}</button>
    </div>
  );
  if (viewer === null) return <Loading t={t} />;
  const Show = viewer ? Embedded : Pages;
  return <Show url={url} title={title} t={t} onFail={fail} />;
}

const Loading = ({ t }: { t: Dict }) => (
  <div className="flex h-[86dvh] items-center justify-center rounded-lg bg-ink-2 text-haze"><p role="status">{t.loading}</p></div>
);

/** The browser's own viewer. It gets the file from the page's memory, where a download manager can't take it. */
function Embedded({ url, title, t, onFail }: Shown) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    let made: string | undefined;
    loadPdf(url, stop.signal).then((data) => {
      if (stop.signal.aborted) return;
      made = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      setSrc(made);
    }).catch(() => { if (!stop.signal.aborted) onFail(); });
    return () => { stop.abort(); setSrc(null); if (made) URL.revokeObjectURL(made); };
  }, [url, onFail]);
  return src ? <iframe src={src} title={title} className="h-[86dvh] w-full rounded-lg bg-white" /> : <Loading t={t} />;
}

function Pages({ url, title, t, onFail }: Shown) {
  const [pdf, setPdf] = useState<{ doc: PDFDocumentProxy; ratio: number } | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    (async () => {
      const [{ getDocument, GlobalWorkerOptions }, data] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), loadPdf(url, stop.signal)]);
      if (stop.signal.aborted) return;
      GlobalWorkerOptions.workerSrc = `${FILES}/pdf.worker.min.mjs`;
      task = getDocument({ data, wasmUrl: `${FILES}/wasm/`, cMapUrl: `${FILES}/cmaps/`, standardFontDataUrl: `${FILES}/standard_fonts/`, iccUrl: `${FILES}/iccs/` });
      const doc = await task.promise;
      const { width, height } = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (!stop.signal.aborted) setPdf({ doc, ratio: width / height });
    })().catch(() => { if (!stop.signal.aborted) onFail(); });
    // Next.js may keep this page hidden after the visitor leaves it, so the closed document must not be there when they return.
    return () => { stop.abort(); setPdf(null); void task?.destroy(); };
  }, [url, onFail]);

  if (!pdf) return <Loading t={t} />;
  const total = pdf.doc.numPages;
  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      {Array.from({ length: total }, (_, i) => (
        <div key={i}>
          <Page doc={pdf.doc} number={i + 1} guess={pdf.ratio} label={`${title} (${i + 1}/${total})`} onFail={onFail} />
          <p dir="ltr" aria-hidden className="mt-1.5 text-center text-xs text-mist">{i + 1} / {total}</p>
        </div>
      ))}
    </div>
  );
}

/** One page. It is drawn when it comes near the screen and cleared when it is far again, because phones have little memory for drawings. */
function Page({ doc, number, guess, label, onFail }: { doc: PDFDocumentProxy; number: number; guess: number; label: string; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(guess); // width over height: the first page's, until this one is read

  useEffect(() => {
    const watch = new IntersectionObserver((seen) => setNear(seen[seen.length - 1].isIntersecting), { rootMargin: "100% 0px" });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    const canvas = ref.current!;
    let task: RenderTask | undefined;
    let gone = false;
    (async () => {
      const page = await doc.getPage(number);
      if (gone) return;
      const { width, height } = page.getViewport({ scale: 1 });
      setRatio(width / height);
      const sharp = Math.max(canvas.clientWidth * devicePixelRatio, MIN_WIDTH) / width;
      const viewport = page.getViewport({ scale: Math.min(sharp, Math.sqrt(MAX_PIXELS / (width * height))) });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise;
    })().catch(() => { if (!gone) onFail(); });
    return () => { gone = true; task?.cancel(); canvas.width = canvas.height = 0; };
  }, [near, doc, number, onFail]);

  // PDF.js places every letter from its left edge. A canvas inside the Arabic page would measure from the right and scatter them.
  return <canvas ref={ref} dir="ltr" role="img" aria-label={label} className="block w-full rounded-lg bg-white" style={{ aspectRatio: ratio }} />;
}
