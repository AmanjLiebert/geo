import type { Metadata } from "next";
import { List, MapPinned } from "lucide-react";
import Link from "@/components/safe-link";
import { PlaceSearch, VisitorMap } from "@/components/visitor-map/visitor-map";
import styles from "@/components/visitor-map/visitor-map.module.css";
import { listPublicMapEntries } from "@/lib/public-map-api";
import { mapContentTypes, parseMapBounds, type MapBrowseOptions } from "@/lib/visitor-map-api";

export const metadata: Metadata = {
  title: "Geological Map",
  description: "Explore geological places in Kurdistan through published field records, photos, and videos.",
};
export const dynamic = "force-dynamic";
const pageSize = 12;
const maxPage = Math.floor(1_000_000 / pageSize) + 1;
const markerPageSize = 50;
const markerPages = 4;

async function loadMap(query: string, options: MapBrowseOptions) {
  const first = await listPublicMapEntries(markerPageSize, 0, query, options);
  if (!first?.hasMore) return first;

  const count = Math.min(markerPages, Math.ceil((first.total ?? markerPageSize * markerPages) / markerPageSize));
  const pages = await Promise.all(Array.from({ length: count - 1 }, (_, index) =>
    listPublicMapEntries(markerPageSize, (index + 1) * markerPageSize, query, options),
  ));
  const places = new Map(first.items.map((entry) => [entry.id, entry]));
  let hasMore: boolean = first.hasMore;
  for (const page of pages) {
    if (!page) break;
    page.items.forEach((entry) => places.set(entry.id, entry));
    hasMore = page.hasMore;
    if (!hasMore) break;
  }
  return { items: [...places.values()], total: first.total, hasMore };
}

export default async function MapsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const view = params.view === "map" ? "map" : "list";
  const resultsOpen = view === "map" && params.results === "1";
  const inputPage = Number(params.page);
  const page = Number.isSafeInteger(inputPage) && inputPage > 0 && inputPage <= maxPage ? inputPage : 1;
  const offset = (page - 1) * pageSize;
  const content = mapContentTypes.find((value) => value === params.content);
  const sort = params.sort === "name" ? "name" : undefined;
  const bounds = typeof params.bounds === "string" && parseMapBounds(params.bounds) ? params.bounds : undefined;
  const options = { content, sort, bounds } satisfies MapBrowseOptions;
  const selectedId = typeof params.place === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(params.place)
    ? params.place : undefined;
  const [results, map] = await Promise.all([
    listPublicMapEntries(pageSize, offset, query, options),
    view === "map" ? loadMap(query, options) : null,
  ]);
  const selected = selectedId ? results?.items.find((entry) => entry.id === selectedId)
    ?? map?.items.find((entry) => entry.id === selectedId)
    ?? (await listPublicMapEntries(1, 0, "", { entry: selectedId }))?.items[0] : undefined;
  function pageLink(number: number, mode = view, showResults = resultsOpen) {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (content) search.set("content", content);
    if (sort) search.set("sort", sort);
    if (bounds) search.set("bounds", bounds);
    if (number > 1) search.set("page", String(number));
    if (mode === "map") {
      search.set("view", mode);
      if (showResults) search.set("results", "1");
    }
    return search.size ? `/maps?${search}` : "/maps";
  }
  const hasFilters = Boolean(query || content || sort || bounds);

  return <main id="main-content" tabIndex={-1} className={styles.page}>
    <header className={styles.pageHeader}>
      <div>
        <h1>Geological Map</h1>
        <p>Explore Kurdistan’s landscapes, outcrops, and field records.</p>
      </div>
      <nav className={styles.viewSwitch} aria-label="Browse view">
        <Link href={pageLink(1, "list")} aria-current={view === "list" ? "page" : undefined}>
          <List size={18} aria-hidden="true" /> Browse Places
        </Link>
        <Link href={pageLink(1, "map")} aria-current={view === "map" ? "page" : undefined}>
          <MapPinned size={18} aria-hidden="true" /> Map Mode
        </Link>
      </nav>
    </header>
    <PlaceSearch query={query} view={view} options={options} />
    {selected || results?.items.length || (view === "map" && bounds && results) ? <VisitorMap
      key={pageLink(page)} entries={results?.items ?? []} total={results?.total} mapEntries={map?.items ?? []}
      mapUnavailable={view === "map" && !map} overviewComplete={map?.hasMore === false}
      offset={offset} view={view} browseHref={pageLink(page)} selected={selected} bounds={bounds} resultsOpen={resultsOpen}
      pagination={(page > 1 || results?.hasMore) && <nav key="pagination" aria-label="Place results pages" className={styles.pagination}>
        {page > 1 && <Link data-ui-action="pagination" data-ui-direction="previous" aria-label="Previous page" href={pageLink(page - 1, view, true) + (view === "map" ? "#map-results" : "#browse-places")}>Previous</Link>}
        <span>Page {page}</span>
        {results?.hasMore && page < maxPage && <Link data-ui-action="pagination" data-ui-direction="next" aria-label="Next page" href={pageLink(page + 1, view, true) + (view === "map" ? "#map-results" : "#browse-places")}>Next</Link>}
      </nav>} /> : (
      <div className={styles.empty} role="status">
        <p>{!results ? "The geological map is temporarily unavailable." :
          page > 1 ? "There are no more places on this page." :
          hasFilters ? "No places matched your search or filters." : "No places have been published yet."}</p>
        {!results && <Link data-ui-action="secondary" href={pageLink(page)}>Try Again</Link>}
        {results && page > 1 && <Link data-ui-action="pagination" href={pageLink(1)}>First Page</Link>}
      </div>
    )}
  </main>;
}
