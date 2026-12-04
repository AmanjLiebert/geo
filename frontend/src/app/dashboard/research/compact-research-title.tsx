"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./research-dashboard.module.css";

export function CompactResearchTitle({ title }: { title: string }) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const previewId = useId();
  const [clipped, setClipped] = useState(false);
  const [position, setPosition] = useState<"above" | "below" | null>(null);

  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    function measure() {
      const label = element?.querySelector<HTMLElement>("[data-title-label]");
      const overflow = Boolean(label && label.scrollWidth > label.clientWidth);
      setClipped(overflow);
      if (!overflow) setPosition(null);
    }
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    return () => resize.disconnect();
  }, [title]);

  useEffect(() => {
    if (!position) return;
    function dismiss(event: KeyboardEvent | PointerEvent) {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !wrapper.current?.contains(event.target as Node)) {
        setPosition(null);
      }
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [position]);

  function show() {
    const bounds = wrapper.current?.getBoundingClientRect();
    if (bounds) setPosition(bounds.bottom > window.innerHeight * 0.6 ? "above" : "below");
  }

  const label = <span data-title-label className={styles.titleLabel} dir="auto">{title}</span>;
  return <span className={styles.compactTitle} ref={wrapper}
    onPointerEnter={(event) => { if (clipped && event.pointerType === "mouse") show(); }}
    onPointerLeave={(event) => {
      if (event.pointerType === "mouse" && !wrapper.current?.contains(document.activeElement)) setPosition(null);
    }}>
    {clipped ? <button className={styles.titleButton} type="button" aria-expanded={position !== null}
      aria-controls={previewId} onFocus={(event) => { if (event.target.matches(":focus-visible")) show(); }}
      onBlur={() => setPosition(null)} onClick={() => { if (position) setPosition(null); else show(); }}>{label}</button> : label}
    {clipped && <span id={previewId} dir="auto" aria-hidden="true" className={styles.titlePreview}
      data-position={position ?? undefined} hidden={position === null}>{title}</span>}
  </span>;
}
