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
  badge, context, className, duplicate, showImageFallback, squareImage, layout, eyebrow, mobileEyebrow, eagerImage,
  byline, actionHref,
}: {
  title: string;
  titleId?: string;
  heading?: "h2" | "h3";
  summary: string;
  image?: MediaAsset;
  imageSizes?: string;
  href: string;
  action: string;
  badge?: ReactNode;
  context?: string;
  className?: string;
  duplicate?: boolean;
  showImageFallback?: boolean;
  squareImage?: boolean;
  layout?: "grid" | "catalogue" | "result" | "compact" | "place" | "placePreview";
  eyebrow?: string;
  mobileEyebrow?: string;
  eagerImage?: boolean;
  byline?: string;
  actionHref?: string;
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const imageSrc = image?.src;
  const hasImage = Boolean(imageSrc && imageSrc !== failedSrc);
  const place = layout === "place" || layout === "placePreview";
  const tileClass = [
    styles.tile,
    (layout === "grid" || layout === "catalogue" || place) && styles.gridTile,
    layout === "catalogue" && styles.catalogueTile,
    place && styles.placeTile,
    layout === "placePreview" && styles.placePreviewTile,
    layout === "result" && styles.resultTile,
    layout === "compact" && styles.compactTile,
    className,
  ].filter(Boolean).join(" ");
  const actionContent = <><span>{action}</span><ArrowUpRight aria-hidden="true" /></>;
  const content = <>
    {(hasImage || showImageFallback) && <div className={squareImage ? `${styles.visual} ${styles.squareVisual}` : styles.visual}>
      {hasImage && imageSrc
        ? <Image src={imageSrc} alt={duplicate ? "" : image?.alt ?? ""} fill draggable={false} sizes={imageSizes}
            loading={eagerImage ? "eager" : undefined}
            ref={place ? (node) => {
              if (node?.complete && node.naturalWidth === 0) setFailedSrc(imageSrc);
            } : undefined}
            onError={() => setFailedSrc(imageSrc)} />
        : <span className="catalog-media-placeholder"><GeoArchiveIcon aria-hidden="true" /><small>No image</small></span>}
    </div>}
    <div className={styles.copy}>
      {badge && <div className={styles.meta}>{badge}</div>}
      {eyebrow && <small className={styles.eyebrow}>{eyebrow}</small>}
      {mobileEyebrow && <small className={styles.mobileEyebrow}>{mobileEyebrow}</small>}
      <Heading id={titleId} dir={place || actionHref ? "auto" : undefined}>
        {actionHref ? <Link className={styles.titleLink} href={href}>{title}</Link> : title}
      </Heading>
      {byline && <small className={styles.byline}>By <bdi>{byline}</bdi></small>}
      {summary && <p dir={place || actionHref ? "auto" : undefined}>{summary}</p>}
      {context && <small className={styles.context} dir={place ? "auto" : undefined}>{context}</small>}
    </div>
    {actionHref ? <Link data-ui-action="secondary" className={`${styles.cardFooter} ${styles.cardAction}`} href={actionHref} aria-label={`${action} – ${title}`}>
      {actionContent}
    </Link> : <div className={styles.cardFooter}>{actionContent}</div>}
  </>;

  return actionHref ? <article className={tileClass} aria-labelledby={titleId}>{content}</article> :
    <Link className={tileClass} href={href} tabIndex={duplicate ? -1 : undefined}>{content}</Link>;
}
