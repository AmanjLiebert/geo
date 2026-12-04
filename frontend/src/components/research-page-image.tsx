"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "./research-document-reader.module.css";

export function ResearchPageImage({ src, page, nextPageSrc, privatePreview = false }: {
  src: string;
  page: number;
  nextPageSrc?: string;
  privatePreview?: boolean;
}) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (state !== "loaded" || !nextPageSrc || document.hidden) return;
    const controller = new AbortController();
    // Warm the API without fetching image bytes into the browser until the page is opened.
    void fetch(nextPageSrc, {
      method: "HEAD",
      credentials: privatePreview ? "include" : "same-origin",
      cache: "no-store",
      signal: controller.signal,
    }).catch(() => {});
    return () => controller.abort();
  }, [nextPageSrc, privatePreview, state]);

  return <div className={styles.pageImage} data-state={state} aria-busy={state === "loading"}>
    {state === "loading" && <p role="status">Loading Page {page}…</p>}
    {state === "failed" ? <div>
      <p role="alert">This page could not be opened. Check your connection and try again.</p>
      <button className={controls.button} type="button" onClick={() => {
        setState("loading");
        setRetry((value) => value + 1);
      }}><RefreshCw aria-hidden="true" />Try Again</button>
    </div> : <Image
      key={retry}
      src={src}
      alt={`Page ${page} of the publication (image)`}
      width={1800}
      height={1800}
      loading="eager"
      fetchPriority="high"
      unoptimized
      crossOrigin={privatePreview ? "use-credentials" : undefined}
      className={state === "loaded" ? undefined : styles.loadingImage}
      onLoad={() => setState("loaded")}
      onError={() => setState("failed")}
    />}
  </div>;
}
