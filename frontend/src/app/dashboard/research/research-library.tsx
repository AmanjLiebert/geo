"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, PencilLine, Search } from "lucide-react";
import { calculatePagination, formatDate, formatResearchStatus } from "@/components/dashboard/dashboard-list-utils";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import controls from "@/components/dashboard/editor-controls.module.css";
import Link from "@/components/safe-link";
import { SessionSignInLink } from "@/components/session-sign-in-link";
import { DashboardApiError } from "@/lib/dashboard-api";
import { libraryPageSize, listResearchLibrary, researchLibraryHref, researchLibraryPath, type ResearchLibraryFilters } from "@/lib/research-library-api";
import { ResearchHeader } from "./research-header";
import { CompactResearchTitle } from "./compact-research-title";
import styles from "./research-dashboard.module.css";

const formatNumber = new Intl.NumberFormat("en");

export function ResearchLibrary({ filters }: { filters: ResearchLibraryFilters }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof listResearchLibrary>> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const archived = filters.status === "archived";

  useEffect(() => {
    const controller = new AbortController();
    listResearchLibrary(filters, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setError(error); });
    return () => controller.abort();
  }, [filters, retry]);

  const total = result?.total ?? 0;
  const pagination = calculatePagination(total, libraryPageSize, (filters.page - 1) * libraryPageSize);
  const resetHref = archived ? `${researchLibraryPath}?status=archived` : researchLibraryPath;
  const filtered = Boolean(filters.q || (filters.status !== "active" && !archived));
  const pageHref = (page: number) => researchLibraryHref({ ...filters, page });

  return <div className={styles.workspace}>
    <ResearchHeader section={archived ? "archives" : "library"} />
    <section className={styles.surface} aria-label={archived ? "Archived publications" : "Research publications"}>
      <form className={styles.filters} action={researchLibraryPath} autoComplete="off">
        <label>Search Research
          <input type="search" name="q" dir="auto" maxLength={120} defaultValue={filters.q} placeholder="Title, author, type, or DOI…" />
        </label>
        {archived ? <input name="status" type="hidden" value="archived" /> : <label>Status
          <select name="status" defaultValue={filters.status}>
            <option value="active">All Active</option><option value="published">Published</option>
            <option value="in_review">In Review</option><option value="draft">Draft</option>
          </select>
        </label>}
        <label>Sort By
          <select name="sort" defaultValue={filters.sort}>
            <option value="recent">Latest Update</option><option value="title">Title A–Z</option>
          </select>
        </label>
        <button type="submit" className={controls.button}><Search aria-hidden="true" /> Search</button>
      </form>

      {!result && error === null && <p className={styles.message} role="status">Loading research…</p>}
      {error !== null && <div className={styles.message}>
        <EditorFeedback tone="error"><p>Couldn’t load the research library.</p></EditorFeedback>
        {error instanceof DashboardApiError && error.status === 401
          ? <SessionSignInLink className={controls.button}>Sign In Again</SessionSignInLink>
          : <button className={controls.button} type="button" onClick={() => { setError(null); setRetry((value) => value + 1); }}>Try Again</button>}
      </div>}
      {result && <>
        <div className={styles.resultsBar}>
          <p role="status">{formatNumber.format(total)} {total === 1 ? "publication" : "publications"}</p>
          {(filtered || filters.sort !== "recent") && <Link className={styles.textLink} href={resetHref}>Reset Filters</Link>}
        </div>
        {result.items.length > 0 ? <table role="table" className={styles.table} aria-label="Research results">
          <thead><tr><th scope="col">Publication</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Updated</th><th scope="col">Action</th></tr></thead>
          <tbody role="rowgroup">{result.items.map((item) => {
            const title = item.title || "Untitled publication";
            const action = item.canManage ? "Manage" : "View";
            return <tr role="row" key={item.id}>
              <th scope="row" role="rowheader" className={styles.publication}>
                <CompactResearchTitle title={title} />
                <span dir="auto" className={styles.secondary}>{item.author || "Author unavailable"}</span>
              </th>
              <td role="cell" dir="auto" className={styles.type}>{item.researchType || "—"}</td>
              <td role="cell"><span className={styles.badge} data-status={item.status}>{formatResearchStatus(item.status)}</span></td>
              <td role="cell" className={styles.updated}><time dateTime={item.updatedAt}>{formatDate(item.updatedAt)}</time></td>
              <td role="cell" className={styles.rowAction}><Link aria-label={`${action} ${title}`} className={controls.button} href={researchLibraryHref(filters, item.id)}>
                {item.canManage ? <PencilLine aria-hidden="true" /> : <Eye aria-hidden="true" />}{action}
              </Link></td>
            </tr>;
          })}</tbody>
        </table> : <div className={styles.message}>
          <h2>{total > 0 ? "This Page Is Empty" : filtered ? "No Matching Research" : archived ? "No Archived Research" : "No Research in the Library Yet"}</h2>
          {total > 0 ? <Link className={controls.button} href={pageHref(pagination.totalPages)}>Go to Last Page</Link>
            : filtered ? <p>Try a different search or clear the filters.</p>
            : !archived && <p>Research appears here once it enters the managed library.</p>}
        </div>}
        {total > 0 && pagination.totalPages > 1 && result.items.length > 0 && <nav className={styles.pagination} aria-label="Research result pages">
          <span>Page {formatNumber.format(filters.page)} of {formatNumber.format(pagination.totalPages)}</span>
          <div className={controls.actions}>
            {pagination.hasPrev && <Link data-ui-action="pagination" data-ui-direction="previous" className={controls.button} href={pageHref(filters.page - 1)}><ChevronLeft aria-hidden="true" />Previous</Link>}
            {pagination.hasNext && <Link data-ui-action="pagination" data-ui-direction="next" className={controls.button} href={pageHref(filters.page + 1)}>Next<ChevronRight aria-hidden="true" /></Link>}
          </div>
        </nav>}
      </>}
    </section>
  </div>;
}
