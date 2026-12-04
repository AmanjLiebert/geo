"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Layers3, ZoomIn, ZoomOut } from "lucide-react";
import { ReferenceList } from "@/components/content-interface";
import Link from "@/components/safe-link";
import type { GeologicalCategory, GeologicalRecord, GeologicalRecordDetail, MediaAsset } from "@/content/types";
import { CatalogueCard } from "./catalogue-card";
import { buildExploreHref, EXPLORE_PAGE_SIZE, type ExploreQueryState } from "./explore-utils";
import { SavedRecordButton } from "./saved-record-button";
import styles from "./explore-visitor.module.css";

type CollectionEntry = { category: GeologicalCategory; count: number; summary?: string; description?: string };
type RecordLink = { name: string; href: string };

type ExploreRecordBundle = {
  record: GeologicalRecord;
  detail: GeologicalRecordDetail;
  gallery: MediaAsset[];
};

function thumbnailSrc(src: string): string {
  return src.startsWith("/api/v1/public/scientific/") ? `${src}?size=thumbnail` : src;
}

function Thumbnail({ image, cover = false }: { image?: MediaAsset; cover?: boolean }) {
  const [failedSrc, setFailedSrc] = useState("");
  const [containedSrc, setContainedSrc] = useState("");
  if (!image?.src || image.src === failedSrc) return null;
  return <span className={cover ? styles.collectionCover : styles.thumbnail}>
    <Image src={thumbnailSrc(image.src)} alt="" fill sizes={cover ? "(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 400px" : "96px"}
      className={cover && containedSrc === image.src ? styles.containedCover : undefined}
      onLoad={cover ? ({ currentTarget: { naturalWidth, naturalHeight } }) => {
        if (naturalWidth <= naturalHeight) setContainedSrc(image.src);
      } : undefined}
      onError={() => setFailedSrc(image.src)} />
  </span>;
}

function recordCountLabel(count: number) {
  return count === 0 ? "No published records" : `${count} ${count === 1 ? "record" : "records"}`;
}

function SubcategoryCards({ collections }: { collections: CollectionEntry[] }) {
  return <ul className={styles.subcategoryGrid}>{collections.map(({ category, count, summary }) => {
    const titleId = `category-title-${category.slug}`;
    const summaryId = `category-summary-${category.slug}`;
    const countId = `category-count-${category.slug}`;
    return (
      <li key={category.slug}>
        <Link className={styles.categoryCard} href={`/explore/${category.slug}`}
          aria-labelledby={titleId} aria-describedby={summary ? `${summaryId} ${countId}` : countId}>
          <span className={styles.subcategoryMedia}>
            <Layers3 size={22} aria-hidden="true" />
            <Thumbnail image={category.image} />
          </span>
          <div className={styles.categoryCardCopy}>
            <h3 id={titleId}>{category.name}</h3>
            {summary && <p id={summaryId} className={styles.categorySummary}>{summary}</p>}
            <p id={countId} className={styles.categoryCount}>{recordCountLabel(count)}</p>
          </div>
          <ChevronRight className={styles.browseArrow} aria-hidden="true" size={20} />
        </Link>
      </li>
    );
  })}</ul>;
}

function CollectionChooser({ collections }: { collections: CollectionEntry[] }) {
  const [search, setSearch] = useState("");
  const roots = collections.filter(({ category }) => !category.parentSlug);
  const term = search.trim().toLocaleLowerCase();
  const visible = roots.filter(({ category, summary, description }) =>
    `${category.name} ${summary ?? description ?? ""}`.toLocaleLowerCase().includes(term));
  return <section className={styles.collectionIndex} aria-labelledby="explore-title">
    <header className={styles.browseHeader}>
      <div>
        <h1 id="explore-title">Explore collections</h1>
        <p className={styles.lede}>Browse published geological records by subject.</p>
      </div>
      {roots.length > 6 && <label className={styles.field}>
        Find a collection
        <input name="collection" type="search" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Collection name or topic…" />
      </label>}
    </header>
    {visible.length > 0 ? <ul className={`${styles.catalogueGrid} ${styles.categoryGrid}`}>
      {visible.map(({ category, count, summary }) => (
        <li key={category.slug}>
          <CatalogueCard layout="catalogue" href={`/explore/${category.slug}`} heading="h2"
            title={category.name} titleId={`category-title-${category.slug}`} summary={summary ?? ""}
            image={category.image?.src ? { ...category.image, src: thumbnailSrc(category.image.src) } : undefined}
            imageSizes="(max-width: 1060px) 50vw, 400px"
            context={recordCountLabel(count)} action="Open collection" squareImage />
        </li>
      ))}
    </ul> : <div className={styles.empty}>
      <p role="status">{roots.length ? "No collection matches your search." : "No collections have been published yet."}</p>
      {roots.length > 0 && <button data-ui-action="secondary" type="button" className={styles.secondary} onClick={() => setSearch("")}>Clear search</button>}
    </div>}
  </section>;
}


function FullscreenImage({ image, recordName, onClose }: { image: MediaAsset; recordName: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => { if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal(); }, []);
  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => { event.preventDefault(); close(); };
  return <dialog ref={dialogRef} className="catalog-image-dialog" onCancel={onCancel} aria-label={`${recordName} image`}>
    <header>
      <div><span>Image viewer</span><strong>{recordName}</strong></div>
      <div className="catalog-image-dialog-tools">
        <button type="button" data-ui-action="utility" data-ui-size="icon" className="catalog-action catalog-action--light catalog-action--icon" onClick={() => setZoom(Math.max(1, zoom - .5))} disabled={zoom === 1} aria-label="Zoom out"><ZoomOut aria-hidden="true" /></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" data-ui-action="utility" data-ui-size="icon" className="catalog-action catalog-action--light catalog-action--icon" onClick={() => setZoom(Math.min(2.5, zoom + .5))} disabled={zoom === 2.5} aria-label="Zoom in"><ZoomIn aria-hidden="true" /></button>
        <button data-ui-action="close" type="button" className={styles.secondary} onClick={close} autoFocus>Close image</button>
      </div>
    </header>
    <figure><div className="catalog-image-dialog-canvas"><span style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}><Image src={image.src} alt={image.alt} fill priority sizes="100vw" /></span></div><figcaption><span>{image.caption}</span>{image.credit && <small>{image.credit}</small>}</figcaption></figure>
  </dialog>;
}

function RecordReader({
  bundle, position, total, previous, next, initialImage, backHref, recordHref, onImage,
}: {
  bundle: ExploreRecordBundle;
  position?: number;
  total: number;
  previous?: RecordLink;
  next?: RecordLink;
  initialImage: number;
  backHref: string;
  recordHref: string;
  onImage: (index: number) => void;
}) {
  const { record, detail, gallery } = bundle;
  const [activeImage, setActiveImage] = useState(initialImage);
  const [fullscreen, setFullscreen] = useState(false);
  const imageIndex = Math.min(activeImage, Math.max(0, gallery.length - 1));
  const image = gallery[imageIndex];
  const selectImage = (step: number) => {
    const index = (imageIndex + step + gallery.length) % gallery.length;
    setActiveImage(index);
    onImage(index);
  };
  const factSections = detail.sections.filter((section) => section.kind === "facts");
  const references = detail.sections.flatMap((section) => section.kind === "references" ? section.items : []);
  const narrativeSections = detail.sections.filter((section) => section.kind === "prose" || section.kind === "classification");
  const primaryMedia = (detail.media ?? []).find((item) => item.isPrimary);
  const additionalMedia = (detail.media ?? []).filter((item) => !item.isPrimary);
  const relatedRecords = detail.relatedRecords ?? [];
  const summary = record.summary === record.description ? "" : record.summary;
  const hasContent = factSections.length || narrativeSections.length || detail.discovery || detail.formationContext;

  return <article className={styles.recordReader} aria-labelledby="record-title">
    <nav className={styles.readerNav} aria-label="Record navigation">
      <Link data-ui-action="back" className={styles.secondary} href={backHref}><ArrowLeft size={17} aria-hidden="true" />Back to results</Link>
      {position !== undefined && total > 1 && <span className={styles.position}>Record {position} of {total}</span>}
    </nav>

    <header className={styles.recordHeader}>
      <p className={styles.eyebrow}>{record.recordType}<span>{record.status}</span></p>
      <h1 id="record-title">{record.name}</h1>
      {summary && <p className={styles.lede}>{summary}</p>}
      <SavedRecordButton publicId={record.recordId} returnTo={recordHref} />
      {(hasContent || references.length > 0 || additionalMedia.length > 0) && <nav className={styles.jumpLinks} aria-label="On this record">
        {hasContent ? <a href="#record-data" className={styles.link}>Scientific data</a> : null}
        {additionalMedia.length > 0 && <a href="#record-material" className={styles.link}>Supporting material</a>}
        {references.length > 0 && <a href="#record-sources" className={styles.link}>Sources ({references.length})</a>}
      </nav>}
    </header>

    <div className={image ? styles.overviewGrid : undefined}>
      <section className={styles.overview} aria-labelledby="record-overview">
        <h2 id="record-overview">About this record</h2>
        <p className={styles.prose}>{record.description}</p>
        <dl className={styles.classification}>
          <div><dt>Classification</dt><dd>{record.categoryTrail?.join(" / ") || "Scientific record"}</dd></div>
          {record.publishedAt && <div><dt>Published</dt><dd><time dateTime={record.publishedAt}>{new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "Asia/Baghdad" }).format(new Date(record.publishedAt))}</time></dd></div>}
        </dl>
      </section>
      {image && <figure className={styles.recordFigure}>
        <div className={styles.evidenceFrame}>
          <Image src={image.src} alt={image.alt} fill preload sizes="(max-width: 760px) calc(100vw - 32px), 380px" />
        </div>
        {(image.caption || primaryMedia?.rightsStatement || primaryMedia?.licence || image.credit) && <figcaption>
          {image.caption && <p>{image.caption}</p>}
          {(primaryMedia?.rightsStatement || primaryMedia?.licence || image.credit) && <details>
            <summary>Image credits</summary>
            <dl className={styles.classification}>
              {image.credit && <div><dt>Credit</dt><dd>{image.credit}</dd></div>}
              {primaryMedia?.licence && <div><dt>Licence</dt><dd>{primaryMedia.licence}</dd></div>}
              {primaryMedia?.rightsStatement && <div><dt>Rights and source</dt><dd>{primaryMedia.rightsStatement}</dd></div>}
            </dl>
          </details>}
        </figcaption>}
        <div className={styles.imageActions}>
          <button data-ui-action="secondary" type="button" className={styles.secondary} onClick={() => setFullscreen(true)}>Enlarge image</button>
          {gallery.length > 1 && <div className={styles.imageSteps} role="group" aria-label="Record images">
            <button data-ui-size="icon" data-ui-action="pagination" data-ui-direction="previous" type="button" className={styles.secondary} onClick={() => selectImage(-1)} aria-label="Previous image"><ChevronLeft size={18} aria-hidden="true" /></button>
            <span role="status">{imageIndex + 1} / {gallery.length}</span>
            <button data-ui-size="icon" data-ui-action="pagination" data-ui-direction="next" type="button" className={styles.secondary} onClick={() => selectImage(1)} aria-label="Next image"><ChevronRight size={18} aria-hidden="true" /></button>
          </div>}
        </div>
      </figure>}
    </div>

    {hasContent ? <section className={styles.readingSection} aria-labelledby="record-data">
      <h2 id="record-data">Scientific data</h2>
      {factSections.map((section, index) => (
        <section className={styles.factGroup} key={`${section.title}-${index}`}>
          <h3>{section.title}</h3>
          <dl className={styles.facts}>{section.items.map((item, itemIndex) => (
            <div key={`${item.label}-${itemIndex}`}><dt>{item.label}</dt><dd>{item.choices
              ? <ul>{item.choices.map((choice, choiceIndex) => <li key={choiceIndex}>{choice}</li>)}</ul>
              : item.value}</dd></div>
          ))}</dl>
        </section>
      ))}
      {detail.discovery && <section className={styles.prose}><h3>Discovery</h3><p>{detail.discovery}</p></section>}
      {detail.formationContext && <section className={styles.prose}><h3>Geological context</h3><p>{detail.formationContext}</p></section>}
      {narrativeSections.map((section, index) => (
        <section className={styles.prose} key={`${section.title}-${index}`}>
          <h3>{section.title}</h3>
          {section.kind === "classification"
            ? <ul>{section.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>
            : section.body.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
        </section>
      ))}
    </section> : null}

    {additionalMedia.length > 0 && <section className={styles.readingSection} aria-labelledby="record-material">
      <h2 id="record-material">Supporting material</h2>
      <div className={styles.evidenceGrid}>{additionalMedia.map((item) => (
        <article className={styles.evidenceItem} key={item.id}>
          {item.image && <div className={styles.evidenceFrame}><Image src={item.image.src} alt={item.image.alt} fill sizes="(max-width: 760px) 100vw, 340px" /></div>}
          <p className={styles.eyebrow}>{item.kind} · {item.purpose}</p>
          <h3>{item.caption}</h3>
          {!item.image && <p>Preview unavailable online.</p>}
          {item.description && <p>{item.description}</p>}
          <dl className={styles.classification}>
            <div><dt>Rights</dt><dd>{item.rightsStatement}</dd></div>
            {item.licence && <div><dt>Licence</dt><dd>{item.licence}</dd></div>}
            {item.credit && <div><dt>Credit</dt><dd>{item.credit}</dd></div>}
          </dl>
        </article>
      ))}</div>
    </section>}

    {references.length > 0 && <section className={styles.readingSection} aria-labelledby="record-sources">
      <h2 id="record-sources">Sources and evidence</h2>
      <ReferenceList items={references} className={styles.references} />
    </section>}

    {relatedRecords.length > 0 && <section className={styles.readingSection} aria-labelledby="related-records">
      <h2 id="related-records">Related records</h2>
      <ul className={styles.related}>{relatedRecords.map((related) => (
        <li key={`${related.category}-${related.slug}`}>
          <Link className={styles.directoryLink} href={`/explore/${related.category}/${related.slug}`}>
            <Thumbnail image={related.image} />
            <span className={styles.linkCopy}><strong>{related.title}</strong><small>{related.relationshipType} · {related.recordType}</small><span>{related.notes ?? related.summary}</span></span>
            <ChevronRight className={styles.linkIcon} aria-hidden="true" size={18} />
          </Link>
        </li>
      ))}</ul>
    </section>}

    {(previous || next) && <nav className={styles.recordSequence} aria-label="Browse records">
      {previous && <Link data-ui-action="pagination" data-ui-direction="previous" className={styles.directoryLink} href={previous.href}><ChevronLeft aria-hidden="true" /><span className={styles.linkCopy}><small>Previous record</small><strong>{previous.name}</strong></span></Link>}
      {next && <Link data-ui-action="pagination" data-ui-direction="next" className={styles.directoryLink} href={next.href}><span className={styles.linkCopy}><small>Next record</small><strong>{next.name}</strong></span><ChevronRight aria-hidden="true" /></Link>}
    </nav>}
    {fullscreen && image && <FullscreenImage image={image} recordName={record.name} onClose={() => setFullscreen(false)} />}
  </article>;
}


export function ExploreBrowser({
  collections, category, query, records = [], total = 0, lastPage = 1, recordTypes = [], bundle, previous, next, position,
}: {
  collections: CollectionEntry[];
  category?: GeologicalCategory;
  query: ExploreQueryState;
  records?: GeologicalRecord[];
  total?: number;
  lastPage?: number;
  recordTypes?: string[];
  bundle?: ExploreRecordBundle;
  previous?: RecordLink;
  next?: RecordLink;
  position?: number;
}) {
  if (!category) return <main id="main-content" tabIndex={-1} className={styles.page}>
    <CollectionChooser collections={collections} />
  </main>;

  const pathname = `/explore/${category.slug}`;
  const listHref = buildExploreHref(pathname, query, { image: undefined });
  if (bundle) return <main id="main-content" tabIndex={-1} className={`${styles.page} ${styles.recordPage}`}>
    <RecordReader key={bundle.record.recordId} bundle={bundle} position={position} total={total} previous={previous} next={next}
      initialImage={query.image ?? 0} backHref={listHref} recordHref={buildExploreHref(`${pathname}/${bundle.record.slug}`, query)}
      onImage={(index) => {
        window.history.replaceState(null, "", buildExploreHref(`${pathname}/${bundle.record.slug}`, query, {
          image: index || undefined,
        }));
      }} />
  </main>;

  const recordImages = new Map(records.filter(({ image }) => image?.src).map((record) => [record.category, record.image]));
  const children = collections.filter((entry) => entry.category.parentSlug === category.slug)
    .map((entry) => {
      const recordImage = recordImages.get(entry.category.slug);
      return entry.category.image?.src || !recordImage ? entry : {
        ...entry,
        category: { ...entry.category, image: recordImage },
      };
    });
  const start = (query.page - 1) * EXPLORE_PAGE_SIZE;
  const filtered = Boolean(query.q || query.type);
  const pageHref = (page: number) => buildExploreHref(pathname, query, { page, image: undefined });
  const entry = collections.find(({ category: item }) => item.slug === category.slug);
  const parent = collections.find(({ category: item }) => item.slug === category.parentSlug)?.category;
  const description = entry?.description;
  const summary = entry?.summary;
  const sharedChild = records[0]?.category;
  const showChildOnCards = records.some((record) => record.category !== sharedChild);
  const childName = !showChildOnCards && sharedChild !== category.slug ? records[0]?.categoryTrail?.at(-1) : undefined;
  const sharedType = records[0]?.recordType;
  const showTypeOnCards = records.some((record) => record.recordType !== sharedType);
  const listContext = [!showTypeOnCards ? sharedType : undefined, childName].filter(Boolean).join(" · ");
  const hasTypeFilter = recordTypes.length > 1 || Boolean(query.type);
  const hasScopeFilter = Boolean(query.scope) || (category.recordsAllowed && children.some(({ count }) => count > 0));

  return <main id="main-content" tabIndex={-1} className={styles.page}>
    <div className={styles.collectionToolbar}>
      <Link data-ui-action="back" className={`${styles.secondary} ${styles.backLink}`} href={parent ? `/explore/${parent.slug}` : "/explore"}>
        <ArrowLeft size={17} aria-hidden="true" />{parent ? `Back to ${parent.name}` : "Back to collections"}
      </Link>
      {records.length > 0 && <a className={`${styles.link} ${styles.recordsJump}`} href="#catalog-results-title">View records</a>}
    </div>
    <header className={styles.collectionIntro}>
      <div className={styles.collectionProse}>
        <h1>{category.name}</h1>
        {summary && summary !== description && <p className={styles.lede}>{summary}</p>}
        {description && <p className={styles.prose}>{description}</p>}
      </div>
      <Thumbnail image={category.image} cover />
    </header>
    <div className={styles.collectionSections}>
      {children.length > 0 && <section className={styles.subcollections} aria-labelledby="catalog-subcollections">
        <h2 id="catalog-subcollections">Subcategories</h2>
        <SubcategoryCards collections={children} />
      </section>}
      <section className={styles.results} aria-labelledby="catalog-results-title">
        <div className={styles.recordBar}>
          <div>
            <h2 id="catalog-results-title">Records</h2>
            <p role="status">{records.length && lastPage > 1 ? `Showing ${start + 1}–${start + records.length} of ${total} records` : `${total} ${total === 1 ? "record" : "records"}`}</p>
          </div>
          {(hasScopeFilter || hasTypeFilter) && <div className={styles.filterBar}>
            {hasScopeFilter && <nav className={styles.scope} aria-label="Record scope">
              <Link data-ui-action="filter" className={styles.secondary} href={buildExploreHref(pathname, query, { scope: undefined, page: 1 })} aria-current={!query.scope ? "page" : undefined}>
                {!query.scope && <Check aria-hidden="true" size={16} />} Include subcategories
              </Link>
              <Link data-ui-action="filter" className={styles.secondary} href={buildExploreHref(pathname, query, { scope: "direct", page: 1 })} aria-current={query.scope ? "page" : undefined}>
                {query.scope && <Check aria-hidden="true" size={16} />} This category only
              </Link>
            </nav>}
            {hasTypeFilter && <form method="get" action={pathname} className={styles.filters} key={`${category.slug}:${query.q}:${query.type}`}>
              {query.scope && <input type="hidden" name="scope" value={query.scope} />}
              {query.q && <input type="hidden" name="q" value={query.q} />}
              <label className={styles.field}>Record type
                <select name="type" defaultValue={query.type}>
                  <option value="">All types</option>
                  {query.type && !recordTypes.includes(query.type) && <option value={query.type}>{query.type}</option>}
                  {recordTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
              <button data-ui-action="primary" type="submit" className={styles.primary}>Apply</button>
            </form>}
          </div>}
        </div>
        {(listContext || filtered) && <div className={styles.resultsStatus}>
          {listContext && <p className={styles.listContext}>{listContext}</p>}
          {query.q && <p>Search: “{query.q}”</p>}
          {filtered && <Link data-ui-action="secondary" className={styles.secondary} href={buildExploreHref(pathname, query, { q: "", type: "", page: 1 })}>Clear filters</Link>}
        </div>}
        {records.length ? <ul className={styles.catalogueGrid}>{records.map((record) => (
          <li key={record.recordId}>
            <CatalogueCard layout="catalogue" href={buildExploreHref(`${pathname}/${record.slug}`, query, { image: undefined })}
              title={record.name} titleId={`record-${record.recordId}`} summary={record.summary}
              image={record.image?.src ? { ...record.image, src: thumbnailSrc(record.image.src) } : undefined}
              imageSizes="(max-width: 1060px) 50vw, 400px" action="Open record"
              mobileEyebrow={[record.recordType, showChildOnCards ? record.categoryTrail?.at(-1) : undefined].filter(Boolean).join(" · ")}
              context={[showTypeOnCards ? record.recordType : undefined, showChildOnCards ? record.categoryTrail?.at(-1) : undefined].filter(Boolean).join(" · ")} />
          </li>
        ))}</ul> : <div className={styles.empty}>
          <h3>{filtered ? "No matching records" : "No published records yet"}</h3>
          <p>{filtered ? "Clear the filters to see all records." : children.length ? "Browse a subcategory or choose another collection in Explore." : "Choose another collection in Explore."}</p>
        </div>}
        {lastPage > 1 && <nav className={styles.paging} aria-label="Record pages">
          {query.page > 1 && <Link data-ui-action="pagination" data-ui-direction="previous" aria-label="Previous page" href={pageHref(query.page - 1)}>Previous</Link>}
          <span>Page {query.page} of {lastPage}</span>
          {query.page < lastPage && <Link data-ui-action="pagination" data-ui-direction="next" aria-label="Next page" href={pageHref(query.page + 1)}>Next</Link>}
        </nav>}
      </section>
    </div>
  </main>;
}
