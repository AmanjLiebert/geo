import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, FileText, Search, Upload } from "lucide-react";
import { CatalogueCard } from "@/components/catalogue-card";
import Link from "@/components/safe-link";
import { listPublicResearch } from "@/lib/public-research-api";
import {
  parseResearchCatalogue, publicResearchMaxOffset, publicResearchPageSize, researchCatalogueHref,
} from "@/lib/research-catalogue-state";
import { CatalogueRetry } from "./catalogue-retry";
import styles from "./research-catalogue.module.css";

export const metadata: Metadata = {
  title: "Research",
  description: "Explore published geological studies from Geo-Kurdistan and read their PDFs online.",
  alternates: { canonical: "/research" },
};

const number = new Intl.NumberFormat("en");
const summaryLimit = 270;

function summaryExcerpt(summary?: string | null) {
  const text = summary?.trim().replace(/\s+/gu, " ");
  if (!text) return "";
  const characters = Array.from(text);
  if (characters.length <= summaryLimit) return text;

  const preview = characters.slice(0, summaryLimit).join("");
  const lastSpace = preview.lastIndexOf(" ");
  return `${lastSpace > summaryLimit * .75 ? preview.slice(0, lastSpace) : preview}…`;
}

export default async function ResearchPage({ searchParams }: PageProps<"/research">) {
  const state = parseResearchCatalogue(await searchParams);
  const { q, offset } = state;
  const result = await listPublicResearch(q, offset).catch(() => null);
  const hasNext = result?.hasMore && offset < publicResearchMaxOffset;

  function pageHref(nextOffset: number) {
    return `${researchCatalogueHref("/research", { ...state, offset: nextOffset })}#research-results`;
  }

  return <main id="main-content" tabIndex={-1} className={styles.page}>
    <header className={styles.header}>
      <div>
        <h1>Research</h1>
        <p>Geological studies and field reports from Geo-Kurdistan.</p>
      </div>
      <Link className={styles.submit} href="/research/submit"><Upload aria-hidden="true" />Submit Research</Link>
    </header>

    <form className={styles.search} action="/research#research-results" role="search" aria-label="Research">
      <label htmlFor="research-query">Search Research</label>
      <div className={styles.searchControls}>
        <div className={styles.searchInput}>
          <Search aria-hidden="true" />
          <input id="research-query" name="q" type="search" dir="auto" autoComplete="off" defaultValue={q}
            maxLength={120} placeholder="Title, author, or research type…" />
        </div>
        <button data-ui-action="primary" type="submit">Search</button>
      </div>
    </form>

    <section id="research-results" className={styles.results} aria-labelledby="research-results-title">
      {q ? <div className={styles.searchHeading}>
        <h2 id="research-results-title">Results for <bdi>“{q}”</bdi></h2>
        <Link href="/research#research-results">Clear Search</Link>
      </div> : <h2 id="research-results-title" className={styles.visuallyHidden}>Published Research</h2>}

      {!result ? <div className={styles.message} role="alert">
        <h3>Research Is Temporarily Unavailable</h3>
        <p>Try again in a moment.</p>
        <CatalogueRetry />
      </div> : result.items.length === 0 ? <div className={styles.message}>
        <h3>{offset > 0 ? "No Publications on This Page" : q ? "No Matching Research" : "No Published Research Yet"}</h3>
        <p>{offset > 0 ? "Return to the first page to continue browsing." : q
          ? "Try another title, author, or research type." : "Publications will appear here when they’re available."}</p>
        {offset > 0 && <Link href={pageHref(0)}>First Page</Link>}
      </div> : <ul className={styles.publications} role="list">
        {result.items.map((item) => {
          const detailPath = `/research/${item.publicId}`;
          const excerpt = summaryExcerpt(item.summary);
          return <li key={item.publicId}>
            <CatalogueCard layout="catalogue" title={item.title} titleId={`research-${item.publicId}`}
              href={researchCatalogueHref(detailPath, state)} actionHref={researchCatalogueHref(`${detailPath}/read`, state)}
              action="Read Online" summary={excerpt} byline={item.author}
              badge={<span className={styles.cardMeta}>
                {item.researchType && <span className={styles.researchType} dir="auto">{item.researchType}</span>}
                <span className={styles.format}><FileText aria-hidden="true" />
                  <span><strong>PDF</strong> · {number.format(item.pageCount)} {item.pageCount === 1 ? "page" : "pages"}</span>
                </span>
              </span>} />
          </li>;
        })}
      </ul>}

      {result && (offset > 0 || hasNext) && <nav className={styles.pagination} aria-label="Research pages">
        {offset > 0 && <Link data-ui-action="pagination" data-ui-direction="previous" href={pageHref(offset - publicResearchPageSize)} rel="prev"><ChevronLeft aria-hidden="true" />Previous</Link>}
        <span>Page {number.format(offset / publicResearchPageSize + 1)}</span>
        {hasNext && <Link data-ui-action="pagination" data-ui-direction="next" href={pageHref(offset + publicResearchPageSize)} rel="next">Next<ChevronRight aria-hidden="true" /></Link>}
      </nav>}
    </section>
  </main>;
}
