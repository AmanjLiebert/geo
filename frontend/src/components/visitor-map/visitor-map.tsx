"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, MapPin, Search, SlidersHorizontal } from "lucide-react";
import Link from "@/components/safe-link";
import { CatalogueCard } from "@/components/catalogue-card";
import { NeoAction } from "@/components/neo-action";
import { publicAssetUrl } from "@/lib/public-scientific-api";
import { publicMapPath, type MapBrowseOptions, type MapEntry } from "@/lib/visitor-map-api";
import { MapSurface } from "./map-surface";
import styles from "./visitor-map.module.css";

function groupPlaces<Entry extends MapPlace>(entries: Entry[]) {
  const groups = new Map<string, { id: string; label: string; latitude: number; longitude: number; entries: Entry[] }>();
  for (const entry of entries) {
    const key = `${entry.latitude},${entry.longitude},${entry.approximate}`;
    const group = groups.get(key);
    if (group) group.entries.push(entry);
    else groups.set(key, { id: key, label: entry.placeName, latitude: entry.latitude, longitude: entry.longitude, entries: [entry] });
  }
  return [...groups.values()];
}

function PreviewMedia({ entry }: { entry: MapEntry }) {
  const [page, setPage] = useState(1);
  const [unavailable, setUnavailable] = useState(false);
  const media = entry.media;
  if (!media) return null;
  const path = publicAssetUrl(`${publicMapPath}/${encodeURIComponent(entry.id)}`);

  return <figure className={styles.media}>
    {unavailable ? <p role="status">This media is temporarily unavailable.</p> : media.kind === "video" ? (
      <video src={`${path}/video`} controls playsInline preload="none"
        aria-label={media.alt || `Video at ${entry.placeName}`} onError={() => setUnavailable(true)} />
    ) : (
      /* The same-origin policy-aware endpoint serves resized originals and rendered pages. */
      /* eslint-disable @next/next/no-img-element */
      <img
        src={media.kind === "document" ? `${path}/document?page=${page}` : `${path}/image`}
        className={media.kind === "document" ? styles.documentPage : undefined}
        alt={media.kind === "document" ? `Page ${page} of ${entry.placeName}` : media.alt || entry.placeName}
        width={640} height={media.kind === "document" ? 860 : 400} loading="lazy"
        onError={() => setUnavailable(true)}
      />
      /* eslint-enable @next/next/no-img-element */
    )}
    {media.kind === "document" && media.pageCount > 1 && <div className={styles.pageControls}>
      <button data-ui-action="pagination" data-ui-direction="previous" type="button" disabled={page <= 1} onClick={() => { setUnavailable(false); setPage(page - 1); }}>Previous</button>
      <span aria-live="polite">Page {page} of {media.pageCount}</span>
      <button data-ui-action="pagination" data-ui-direction="next" type="button" disabled={page >= media.pageCount} onClick={() => { setUnavailable(false); setPage(page + 1); }}>Next</button>
    </div>}
    {(media.credit || media.licence) && <figcaption>{[media.credit, media.licence].filter(Boolean).join(" · ")}</figcaption>}
  </figure>;
}

type MapPlace = Pick<MapEntry, "id" | "placeName" | "latitude" | "longitude" | "approximate">;
const mediaLabels = { image: "Photo", video: "Video", document: "Document" };
const contentLabels = { record: "Field records", image: "Photos", video: "Videos", document: "Documents" };

export function PlaceSearch({ query, view, options }: { query: string; view: "list" | "map"; options: MapBrowseOptions }) {
  const { content, sort, bounds } = options;
  const [expanded, setExpanded] = useState(Boolean(content || sort));
  return <form className={styles.search} action="/maps">
    {view === "map" && <input type="hidden" name="view" value="map" />}
    {bounds && <input type="hidden" name="bounds" value={bounds} />}
    <label className={styles.searchField} htmlFor="place-search">Search Places
      <input id="place-search" type="search" name="q" maxLength={120} defaultValue={query} autoComplete="off" placeholder="Rawandiz, Bekhal…" />
    </label>
    <div className={styles.filterFields} id="place-filters" data-expanded={expanded}>
      <label>Content
        <select name="content" defaultValue={content ?? ""} aria-describedby="place-filter-help"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}>
          <option value="">All content</option>
          {Object.entries(contentLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <label>Sort By
        <select name="sort" defaultValue={sort ?? ""} aria-describedby="place-filter-help"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}>
          <option value="">Recently updated</option>
          <option value="name">Place name</option>
        </select>
      </label>
      <p className={styles.filterHelp} id="place-filter-help">Filters and sorting apply as soon as you change them.</p>
    </div>
    <button data-ui-action="primary" type="submit" className={styles.searchSubmit} aria-label="Search"><Search size={18} aria-hidden="true" /><span>Search</span></button>
    <button data-ui-action="filter" type="button" className={styles.filterToggle} aria-controls="place-filters" aria-expanded={expanded}
      onClick={() => setExpanded((open) => !open)}><SlidersHorizontal size={16} aria-hidden="true" /> Filters</button>
    {(query || content || sort || bounds) && <div className={styles.activeFilters}>
      {content && <span>Showing {contentLabels[content].toLowerCase()}.</span>}
      {bounds && <span>Limited to the selected map area.</span>}
      <Link data-ui-action="secondary" href={view === "map" ? "/maps?view=map" : "/maps"}>Clear Filters</Link>
    </div>}
  </form>;
}

function PlaceCard({ entry, href, preview = false, first = false }: { entry: MapEntry; href: string; preview?: boolean; first?: boolean }) {
  const image = entry.media?.kind === "image" ? {
    src: publicAssetUrl(`${publicMapPath}/${encodeURIComponent(entry.id)}/image`),
    alt: entry.media.alt || entry.placeName,
    caption: "",
  } : undefined;
  const eyebrow = [entry.record && "Field record", entry.media && mediaLabels[entry.media.kind]].filter(Boolean).join(" · ");
  const recordTitle = entry.record?.title !== entry.placeName ? entry.record?.title : undefined;
  return <CatalogueCard
    layout={preview ? "placePreview" : "place"}
    title={entry.placeName}
    titleId={`${preview ? "map-preview" : "place-title"}-${entry.id}`}
    image={image}
    imageSizes={preview ? "(max-width: 900px) 100vw, 360px" : "(max-width: 88rem) 50vw, 42rem"}
    showImageFallback={Boolean(image)}
    eagerImage={first || preview}
    summary={entry.description || recordTitle || ""}
    eyebrow={eyebrow}
    context={entry.approximate ? "Approximate location" : undefined}
    action="View Place"
    href={href}
  />;
}

export function VisitorMap({ entries, total, mapEntries, mapUnavailable, overviewComplete, offset, view, selected, browseHref, bounds, resultsOpen, pagination }: {
  entries: MapEntry[];
  total?: number;
  mapEntries: MapEntry[];
  mapUnavailable: boolean;
  overviewComplete: boolean;
  offset: number;
  view: "list" | "map";
  selected?: MapEntry;
  browseHref: string;
  bounds?: string;
  resultsOpen: boolean;
  pagination: ReactNode;
}) {
  const places = useMemo(() => groupPlaces(mapEntries), [mapEntries]);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [viewport, setViewport] = useState<string>();
  const [showResults, setShowResults] = useState(resultsOpen);
  const preview = pickedIds.flatMap((id) => places.find((place) => place.id === id)?.entries ?? []);
  const pinnedPlace = preview[0] ?? selected ?? mapEntries[0];

  function browseLink(nextView: "list" | "map", entryId?: string, anchor = "browse-places", area?: string) {
    const params = new URLSearchParams(browseHref.split("?")[1]);
    if (nextView === "map") {
      params.set("view", "map");
      if (showResults) params.set("results", "1");
      else params.delete("results");
    } else {
      params.delete("view");
      params.delete("results");
    }
    if (entryId) params.set("place", entryId);
    if (area) {
      params.set("bounds", area);
      params.delete("page");
    }
    return "/maps" + (params.size ? "?" + params : "") + "#" + anchor;
  }

  const storyEntries = selected ? [selected, ...entries.filter((entry) =>
    entry.id !== selected.id && entry.latitude === selected.latitude
    && entry.longitude === selected.longitude && entry.approximate === selected.approximate,
  )] : [];
  const numbers = new Intl.NumberFormat("en");
  const range = entries.length === 1 ? numbers.format(offset + 1)
    : [offset + 1, offset + entries.length].map((value) => numbers.format(value)).join("–");
  const placeResults = <div className={styles.placeResults}>
    <h2 className={styles.screenReader}>Place Results</h2>
    <p className={styles.resultCount} role="status">
      {!entries.length ? "No places to show" : total === 1 ? "1 place"
        : total !== undefined ? range + " of " + numbers.format(total) + " places" : "Places " + range}
    </p>
    {entries.length > 0 && <ul className={styles.placeCards} role="list">
      {entries.map((entry, index) => <li key={entry.id} id={"place-" + entry.id}>
        <PlaceCard entry={entry} first={view === "list" && index === 0} href={browseLink(view, entry.id, "place-detail")} />
      </li>)}
    </ul>}
    {pagination}
  </div>;

  return <>
    {selected && <section className={styles.story} id="place-detail" aria-labelledby="place-title">
      <Link data-ui-action="back" href={browseLink(view, undefined,
        (view === "list" || showResults) && entries.some((entry) => entry.id === selected.id) ? "place-" + selected.id : "browse-places",
      )}>Back to Places</Link>
      <h2 id="place-title" dir="auto">{selected.placeName}</h2>
      {selected.approximate && <p className={styles.accuracy}><MapPin size={16} aria-hidden="true" /> Approximate location</p>}
      {storyEntries.map((entry) => {
        const title = entry.record?.title ?? entry.placeName;
        return <article className={styles.storyEntry} key={entry.id}>
          {title !== selected.placeName && <h3 dir="auto">{title}</h3>}
          <div className={styles.storyContent}>
            {entry.description && <p className={styles.description} dir="auto">{entry.description}</p>}
            {entry.media && <PreviewMedia entry={entry} />}
            {entry.record && <NeoAction variant="clay" href={`/explore/${encodeURIComponent(entry.record.categorySlug)}/${encodeURIComponent(entry.record.slug ?? entry.record.publicId)}`}>
              View Record <ArrowUpRight size={16} aria-hidden="true" />
            </NeoAction>}
          </div>
        </article>;
      })}
      {!selected.approximate && <NeoAction className={styles.googleLink} variant="light"
        href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([selected.latitude, selected.longitude].join(","))}>
        Open in Google Maps <ArrowUpRight size={16} aria-hidden="true" />
      </NeoAction>}
    </section>}

    <section className={styles.results} aria-label={view === "list" ? "Browse places" : "Map mode"} id="browse-places">
      {view === "list" ? placeResults : <div className={styles.mapExperience}>
        <div className={styles.mapViewport}>
          <MapSurface terrain markers={places} allowTouchGestures={dragging} onMarkerPick={setPickedIds}
            bounds={bounds} onViewportChange={setViewport} />
          <button data-ui-action="utility" type="button" className={styles.dragToggle} aria-pressed={dragging} onClick={() => setDragging((value) => !value)}>
            Drag to Pan
          </button>
        </div>
        <div className={styles.mapControls}>
          <p className={styles.resultCount} role="status">
            {mapUnavailable ? "Map places are temporarily unavailable." : !places.length ? "No places in this area."
              : `${numbers.format(places.length)} mapped ${places.length === 1 ? "location" : "locations"}${overviewComplete ? "" : " shown"}`}
          </p>
          {viewport && <Link data-ui-action="utility" className={styles.control} href={browseLink("map", undefined, "browse-places", viewport)}>Search This Area</Link>}
          <button data-ui-action="utility" className={styles.control} type="button" aria-expanded={showResults} aria-controls="map-results"
            onClick={() => setShowResults((open) => !open)}>{showResults ? "Hide Results" : "Show Results"}</button>
        </div>
        <div className={styles.mapSelection} aria-label="Selected places">
          {pinnedPlace ? <>
            <h2 className={styles.selectionLabel}>{preview.length ? "Selected Place" : "Place Preview"}</h2>
            <p className={styles.screenReader} role="status">{preview.length ? pinnedPlace.placeName : ""}</p>
            <PlaceCard key={pinnedPlace.id} preview entry={pinnedPlace} href={browseLink("map", pinnedPlace.id, "place-detail")} />
            {preview.length > 1 && <details className={styles.morePlaces}>
              <summary>{numbers.format(preview.length - 1)} More {preview.length === 2 ? "Place" : "Places"} at This Location</summary>
              <ul className={styles.placeRows}>
                {preview.slice(1).map((entry) => <li key={entry.id}>
                  <Link className={styles.placeRow} href={browseLink("map", entry.id, "place-detail")}>
                    <span><strong dir="auto">{entry.placeName}</strong>{entry.approximate && <small>Approximate location</small>}</span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </li>)}
              </ul>
            </details>}
          </> : <p>Select a pin to view a place.</p>}
          {!mapUnavailable && !overviewComplete && <p className={styles.mapHint}>Zoom in and choose Search This Area to find more places.</p>}
        </div>
        <div id="map-results" className={styles.mapResults} hidden={!showResults}>{showResults && placeResults}</div>
      </div>}
    </section>
  </>;
}

export function HomepageMapPreview({ entries }: { entries: MapEntry[] }) {
  const places = useMemo(() => groupPlaces(entries), [entries]);
  return <div className={styles.homePreview}>
    <MapSurface markers={places} compact />
    <div className={styles.homePlaces}>
      <h3>{places.length ? "Places to Explore" : "Kurdistan Region"}</h3>
      {places.length ? <ol>{places.map((place) => <li key={place.id}>
        <Link href={`/maps?${new URLSearchParams({ q: place.label.slice(0, 120), place: place.entries[0].id })}#place-detail`} dir="auto">{place.label}</Link>
      </li>)}</ol> : <p>No field locations have been published yet.</p>}
    </div>
  </div>;
}
