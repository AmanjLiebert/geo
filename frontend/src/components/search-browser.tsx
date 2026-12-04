import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import Link from "@/components/safe-link";
import { EmptyState, ResultsHeader, SearchResultCard } from "@/components/content-interface";
import type { SearchResult } from "@/content/types";
import type { PublicSearchFilters } from "@/lib/public-search";

const types = [
  { value: "record", label: "Geological records" },
  { value: "research", label: "Published research" },
] as const;

export function SearchBrowser({ filters, results, recordsUnavailable, researchUnavailable }: {
  filters: PublicSearchFilters;
  results: SearchResult[];
  recordsUnavailable: boolean;
  researchUnavailable: boolean;
}) {
  const labels = { type: "Content type", region: "Region", age: "Geological age", formation: "Formation" };
  const { q, ...refinements } = filters;
  const active = Object.entries(refinements).filter(([, value]) => value) as [keyof typeof labels, string][];
  const filtered = Boolean(q || active.length);
  const grouped = types
    .map((type) => ({ ...type, results: results.filter((result) => result.kind === type.value) }))
    .filter((group) => group.results.length > 0);

  return <>
    <section className="search-workspace"><div className="shell">
      <form className="global-search-form" action="/search">
        <label htmlFor="global-search">{filters.type === "research" ? "Research title, author, or type" : "Record title, category or keyword"}</label>
        <div><Search aria-hidden="true" /><input id="global-search" name="q" type="search" defaultValue={q} maxLength={120} placeholder="Try calcite or Cretaceous…" /><button type="submit" data-ui-action="primary">Search</button></div>
        {active.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      </form>
      {active.length > 0 && <p className="search-active-filters">
        {active.map(([key, value]) => <span key={key}>{labels[key]}: {key === "type" ? types.find((type) => type.value === value)?.label : value}</span>)}
      </p>}
      <details className="search-refinements">
        <summary data-ui-action="disclosure"><span><SlidersHorizontal aria-hidden="true" />Refine results</span><ChevronDown aria-hidden="true" /></summary>
        <div className="search-refinement-content">
          <form action="/search">
            <input type="hidden" name="q" value={q} />
            <label>Content type<select name="type" defaultValue={filters.type === "research" ? "research" : ""}>
              <option value="">Published geological records</option>
              <option value="research">Published research</option>
            </select></label>
            <label>Region<input name="region" defaultValue={filters.region} maxLength={120} placeholder="Erbil Governorate…" /></label>
            <label>Geological age<input name="age" defaultValue={filters.age} maxLength={120} placeholder="Cretaceous…" /></label>
            <label>Formation<input name="formation" defaultValue={filters.formation} maxLength={120} placeholder="Formation name…" /></label>
            <button type="submit" data-ui-action="primary">Apply filters</button>
          </form>
        </div>
      </details>
    </div></section>
    <section className="subpage-section"><div className="shell">
      {(recordsUnavailable || researchUnavailable) && <div className="empty-state" role="alert">
        <h2>{researchUnavailable ? "Published research is temporarily unavailable" : "Published records are temporarily unavailable"}</h2>
        <p>Try again to search the geological archive.</p>
        <form action="/search">
          {Object.entries(filters).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
          <button type="submit" data-ui-action="primary">Try again</button>
        </form>
      </div>}
      {grouped.length > 0 ? <>
        <ResultsHeader count={results.length} label={results.length === 1 ? "result" : "results"} resetHref="/search" filtered={filtered} />
        <div className="search-groups">{grouped.map((group) => <section key={group.value}>
          <header><h2>{group.label}</h2></header>
          <div>{group.results.map((result) => <SearchResultCard result={result} key={`${result.kind}-${result.slug}`} />)}</div>
        </section>)}</div>
      </> : filtered ? !recordsUnavailable && !researchUnavailable && <EmptyState title="No matching results" text="Try a shorter term or remove a filter." resetHref="/search" />
        : <div className="search-start"><Search aria-hidden="true" /><h2>Start with a geological clue</h2><p>Search for a title or keyword, or use the filters to browse by context.</p><Link href="/explore">Browse collections</Link></div>}
    </div></section>
  </>;
}
