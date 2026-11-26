"use client";

import Image from "next/image";
import Link from "@/components/safe-link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { GeologicalCategory } from "@/content/types";
import { GeoArchiveIcon } from "./geo-icons";
import { NeoBadge } from "./neo-badge";
import styles from "./category-marquee.module.css";

function CollectionVisual({ image }: { image: GeologicalCategory["image"] }) {
  const [failed, setFailed] = useState(false);
  if (!image.src || failed) {
    return <span className="catalog-media-placeholder"><GeoArchiveIcon aria-hidden="true" /><small>No image</small></span>;
  }
  return <Image src={image.src} alt={image.alt} fill sizes="(max-width: 680px) 265px, (max-width: 1200px) 28vw, 340px" onError={() => setFailed(true)} />;
}

export function CategoryMarquee({ categories }: { categories: GeologicalCategory[] }) {
  const viewportRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const update = () => {
      const distance = Math.abs(viewport.scrollLeft);
      const previous = distance > 1;
      const next = distance + viewport.clientWidth + 1 < viewport.scrollWidth;
      setEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(track);
    viewport.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  function scroll(direction: -1 | 1) {
    if (direction < 0 ? !edges.previous : !edges.next) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rtl = getComputedStyle(viewport).direction === "rtl";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollBy({ left: viewport.clientWidth * direction * (rtl ? -1 : 1), behavior: reducedMotion ? "instant" : "smooth" });
  }

  return <>
    <div className={styles.controls}>
      <button type="button" data-ui-action="pagination" onClick={() => scroll(-1)} aria-controls="collection-rail" aria-disabled={!edges.previous}><ChevronLeft aria-hidden="true" /> Previous</button>
      <button type="button" data-ui-action="pagination" onClick={() => scroll(1)} aria-controls="collection-rail" aria-disabled={!edges.next}>Next <ChevronRight aria-hidden="true" /></button>
    </div>
    <nav ref={viewportRef} id="collection-rail" className={styles.viewport} aria-label="Geological collections">
      <div ref={trackRef} className={styles.group}>
        {categories.map((item) => (
          <Link className={styles.tile} href={`/explore/${item.slug}`} key={item.slug}>
            <div className={styles.visual}><CollectionVisual image={item.image} /></div>
            <div className={styles.copy}>
              <div className={styles.meta}><NeoBadge className={styles.countBadge}>{item.recordCount} {item.recordCount === 1 ? "record" : "records"}</NeoBadge></div>
              <h3>{item.name}</h3>
              <p>{item.description}</p>
            </div>
            <div className={styles.cardFooter}><span>Open collection</span><ArrowUpRight aria-hidden="true" /></div>
          </Link>
        ))}
      </div>
    </nav>
  </>;
}
