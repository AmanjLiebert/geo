"use client";

import { useEffect, useState } from "react";
import { AlignLeft, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import controls from "@/components/dashboard/editor-controls.module.css";
import { ResearchPageImage } from "./research-page-image";
import styles from "./research-document-reader.module.css";

const number = new Intl.NumberFormat("en");

export function ResearchDocumentReader({ endpoint, pageCount, initialPage = 1, readerPath }: {
  endpoint: string;
  pageCount: number;
  initialPage?: number;
  readerPath?: string;
}) {
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState("width");
  const [textMode, setTextMode] = useState(false);

  useEffect(() => {
    if (!readerPath) return;
    function readHistory() {
      const value = Number(new URLSearchParams(window.location.search).get("page") ?? 1);
      if (Number.isInteger(value) && value >= 1 && value <= pageCount) setPage(value);
    }
    window.addEventListener("popstate", readHistory);
    return () => window.removeEventListener("popstate", readHistory);
  }, [pageCount, readerPath]);

  function goTo(next: number) {
    if (next < 1 || next > pageCount || next === page) return;
    if (readerPath) {
      const url = new URL(readerPath, window.location.origin);
      if (next > 1) url.searchParams.set("page", String(next));
      window.history.pushState(null, "", url);
    }
    setPage(next);
  }

  return <section className={styles.reader} data-zoom={zoom} aria-label="Document reader">
    <div className={styles.toolbar}>
      <div className={styles.pageControls} aria-label="Document pages" role="group">
        <button data-ui-action="pagination" data-ui-direction="previous" className={controls.button} type="button" aria-label="Previous page" disabled={page === 1} onClick={() => goTo(page - 1)}><ChevronLeft aria-hidden="true" /><span className={styles.wideLabel}>Previous</span></button>
        <label className={styles.pageSelect}>
          <span>Page</span>
          <select value={page} onChange={(event) => goTo(Number(event.target.value))}>
            {Array.from({ length: pageCount }, (_, index) => <option key={index + 1} value={index + 1}>{number.format(index + 1)}</option>)}
          </select>
        </label>
        <span className={styles.pageTotal} role="status" aria-label={`Page ${page} of ${pageCount}`}>of {number.format(pageCount)}</span>
        <button data-ui-action="pagination" data-ui-direction="next" className={controls.button} type="button" aria-label="Next page" disabled={page === pageCount} onClick={() => goTo(page + 1)}><span className={styles.wideLabel}>Next</span><ChevronRight aria-hidden="true" /></button>
      </div>
      <div className={styles.viewControls}>
      <button data-ui-action="utility" className={controls.button} type="button" aria-pressed={textMode} onClick={() => setTextMode((value) => !value)}>
        <AlignLeft aria-hidden="true" />Page Text
      </button>
      {!textMode && <label className={styles.zoomControl}>
        <span><ZoomIn aria-hidden="true" />Zoom</span>
        <select value={zoom} onChange={(event) => setZoom(event.target.value)}>
          <option value="page">Fit Page</option><option value="width">Fit Width</option>
          <option value="150">150%</option><option value="200">200%</option>
        </select>
      </label>}
      </div>
    </div>
    <div key={page} className={styles.viewport} tabIndex={0} role="region" aria-label={`Document page ${page}`}>
      {textMode ? <ResearchPageText src={`${endpoint}?page=${page}&format=text`} page={page} privatePreview={!readerPath} />
        : <ResearchPageImage src={`${endpoint}?page=${page}`} page={page} privatePreview={!readerPath}
          nextPageSrc={page < pageCount ? `${endpoint}?page=${page + 1}` : undefined} />}
    </div>
  </section>;
}

function ResearchPageText({ src, page, privatePreview }: { src: string; page: number; privatePreview: boolean }) {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    void fetch(src, { credentials: privatePreview ? "include" : "same-origin", cache: "no-store", signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 401
          ? "Your session expired. Sign in again on the previous page to read this text."
          : "The page text is unavailable. Try again shortly.");
        if (!response.headers.get("Content-Type")?.startsWith("text/plain")) throw new Error("The page text is unavailable.");
        const text = await response.text();
        if (!controller.signal.aborted) setContent(text);
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error && reason.name === "Error"
          ? reason.message : "The page text could not be loaded. Try again.");
      });
    return () => controller.abort();
  }, [src, retry, privatePreview]);

  return <section className={styles.pageText} aria-label={`Text for page ${page}`}>
    <h2>Page {page} Text</h2>
    <p>Text is recognized from the page image. Figures, equations, and reading order may need interpretation.</p>
    <div role="status">{error || (content === null ? "Recognizing page text…" : content ? "Page text ready." : "No text could be recognized on this page.")}</div>
    {error && <button type="button" className={controls.button} onClick={() => { setError(""); setRetry((value) => value + 1); }}>Try Again</button>}
    {content && <div className={styles.transcription} dir="auto">
      {content.split(/\n\s*\n/).map((block, index) => <p key={index}>{block.trim()}</p>)}
    </div>}
  </section>;
}
