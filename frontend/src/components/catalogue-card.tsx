"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import Link from "@/components/safe-link";
import type { MediaAsset } from "@/content/types";
import { GeoArchiveIcon } from "./geo-icons";
import styles from "./category-marquee.module.css";

export function CatalogueCard({
  title, titleId, heading: Heading = "h3", summary, image, imageSizes, href, action,
  badge, context, className, duplicate, showImageFallback, squareImage, layout, eyebrow, mobileEyebrow,
}: {
  title: string;
  titleId?: string;
  heading?: "h2" | "h3";
  summary: string;
  image?: MediaAsset;
  imageSizes: string;
  href: string;
  action: string;
  badge?: ReactNode;
  context?: string;
  className?: string;
  duplicate?: boolean;
  showImageFallback?: boolean;
  squareImage?: boolean;
  layout?: "grid" | "catalogue" | "result" | "compact";
  eyebrow?: string;
  mobileEyebrow?: string;
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const imageSrc = image?.src;
  const hasImage = Boolean(imageSrc && imageSrc !== failedSrc);
  const tileClass = [
    styles.tile,
    (layout === "grid" || layout === "catalogue") && styles.gridTile,
    layout === "catalogue" && styles.catalogueTile,
    layout === "result" && styles.resultTile,
    layout === "compact" && styles.compactTile,
    className,
  ].filter(Boolean).join(" ");
  return (
    <Link className={tileClass} href={href}
      aria-labelledby={titleId} tabIndex={duplicate ? -1 : undefined}>
      {(hasImage || showImageFallback) && <div className={squareImage ? `${styles.visual} ${styles.squareVisual}` : styles.visual}>
        {hasImage && imageSrc
          ? <Image src={imageSrc} alt={duplicate ? "" : image?.alt ?? ""} fill draggable={false} sizes={imageSizes}
              onError={() => setFailedSrc(imageSrc)} />
          : <span className="catalog-media-placeholder"><GeoArchiveIcon aria-hidden="true" /><small>No image</small></span>}
      </div>}
      <div className={styles.copy}>
        {badge && <div className={styles.meta}>{badge}</div>}
        {eyebrow && <small className={styles.eyebrow}>{eyebrow}</small>}
        {mobileEyebrow && <small className={styles.mobileEyebrow}>{mobileEyebrow}</small>}
        <Heading id={titleId}>{title}</Heading>
        {summary && <p>{summary}</p>}
        {context && <small className={styles.context}>{context}</small>}
      </div>
      <div className={styles.cardFooter}>
        <span>{action}</span>
        <ArrowUpRight aria-hidden="true" />
      </div>
    </Link>
  );
}
