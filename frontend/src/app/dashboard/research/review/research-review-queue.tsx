"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileSearch, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { formatDate } from "@/components/dashboard/dashboard-list-utils";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import controls from "@/components/dashboard/editor-controls.module.css";
import Link from "@/components/safe-link";
import { SessionSignInLink } from "@/components/session-sign-in-link";
import { DashboardApiError } from "@/lib/dashboard-api";
import { listResearchSubmissions, researchPageSize } from "@/lib/research-submissions-api";
import { CompactResearchTitle } from "../compact-research-title";
import { ResearchHeader } from "../research-header";
import styles from "../research-dashboard.module.css";
import { reviewQueueHref } from "./review-navigation";

const number = new Intl.NumberFormat("en");

export function ResearchReviewQueue({ page }: { page: number }) {
  const { user } = useAuth();
  return <div className={styles.workspace}>
    <ResearchHeader section="review" />
    {user?.role === "admin" ? <QueueResults page={page} /> : <EditorFeedback tone="warning"><p>Administrators can open the review queue.</p></EditorFeedback>}
  </div>;
}

function QueueResults({ page }: { page: number }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof listResearchSubmissions>> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const offset = (page - 1) * researchPageSize;

  useEffect(() => {
    const controller = new AbortController();
    listResearchSubmissions(offset, true, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setError(error); });
    return () => controller.abort();
  }, [offset, retry]);

  function refresh() {
    setResult(null);
    setError(null);
    setRetry((value) => value + 1);
  }

  return <section className={styles.surface} aria-label="Submissions ready for review">
    <div className={styles.resultsBar}>
      <p role="status">{result && result.items.length > 0 ? `${number.format(offset + 1)}–${number.format(offset + result.items.length)} · Oldest first` : !result && error === null ? "Loading review queue…" : "Ready for Review"}</p>
      <button className={controls.button} type="button" disabled={!result && error === null} onClick={refresh}><RefreshCw aria-hidden="true" />Refresh Queue</button>
    </div>
    {error !== null && <div className={styles.message}>
      <EditorFeedback tone="error"><p>Couldn’t load the review queue.</p></EditorFeedback>
      {error instanceof DashboardApiError && error.status === 401 && <SessionSignInLink className={controls.button}>Sign In Again</SessionSignInLink>}
    </div>}
    {result && (result.items.length === 0 ? <div className={styles.message}>
      <p>{page === 1 ? "No scanned submissions are waiting for review." : "There are no submissions on this page."}</p>
    </div> : <table role="table" className={`${styles.table} ${styles.queueTable}`} aria-label="Research review queue">
      <thead><tr><th scope="col">Submission</th><th scope="col">Submitted By</th><th scope="col">Type</th><th scope="col">Pages</th><th scope="col">Submitted</th><th scope="col">Action</th></tr></thead>
      <tbody role="rowgroup">{result.items.map((item) => <tr role="row" key={item.id}>
        <th scope="row" role="rowheader" className={styles.publication}><CompactResearchTitle title={item.title} /><span dir="auto" className={styles.secondary}>{item.author}</span></th>
        <td role="cell" className={styles.queueSubmitter}>
          <span className={styles.mobileSubmitterLabel}>Submitted by</span>
          <bdi>{item.submitter?.name || item.submitter?.email || "Account unavailable"}</bdi>
          {item.submitter?.name && item.submitter.email && <small><bdi>{item.submitter.email}</bdi></small>}
        </td>
        <td role="cell" dir="auto">{item.researchType}</td>
        <td role="cell" className={styles.queuePages} aria-label={`${item.pageCount} pages`}>{number.format(item.pageCount)}</td>
        <td role="cell" className={styles.updated}><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></td>
        <td role="cell" className={styles.rowAction}><Link className={controls.button} href={reviewQueueHref(page, item.id)} aria-label={`Review ${item.title}`}><FileSearch aria-hidden="true" />Review</Link></td>
      </tr>)}</tbody>
    </table>)}
    {result && (page > 1 || result.hasMore) && <nav className={styles.pagination} aria-label="Review queue pages">
      <span>Page {number.format(page)}</span>
      <div className={controls.actions}>
        {page > 1 && <Link data-ui-action="pagination" data-ui-direction="previous" className={controls.button} href={reviewQueueHref(page - 1)}><ChevronLeft aria-hidden="true" />Previous</Link>}
        {result.hasMore && offset + researchPageSize <= 100_000 && <Link data-ui-action="pagination" data-ui-direction="next" className={controls.button} href={reviewQueueHref(page + 1)}>Next<ChevronRight aria-hidden="true" /></Link>}
      </div>
    </nav>}
  </section>;
}
