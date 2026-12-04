"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, FilePenLine, RefreshCw, Upload } from "lucide-react";
import { CompactResearchTitle } from "@/app/dashboard/research/compact-research-title";
import tableStyles from "@/app/dashboard/research/research-dashboard.module.css";
import Link from "@/components/safe-link";
import { SessionSignInLink } from "@/components/session-sign-in-link";
import { useAuth } from "@/components/auth-provider";
import { getCurrentAccount } from "@/lib/auth-api";
import { ConfirmationDialog } from "@/components/dashboard/confirmation-dialog";
import { ResearchDocumentReader } from "@/components/research-document-reader";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import { formatDate } from "@/components/dashboard/dashboard-list-utils";
import controls from "@/components/dashboard/editor-controls.module.css";
import { useUnsavedChanges } from "@/components/dashboard/use-unsaved-changes";
import { DashboardApiError } from "@/lib/dashboard-api";
import {
  canReplaceResearchSubmission, confirmResearchUpload, listResearchSubmissions, researchFileLimit, researchPageSize,
  ownResearchDocumentEndpoint, resubmitResearchWithExistingPdf,
  uploadResearchPdf, type ResearchMetadata, type ResearchSubmission,
} from "@/lib/research-submissions-api";
import styles from "./research-workspace.module.css";

export function MetadataFields({ value, showSummary = true }: { value?: ResearchMetadata; showSummary?: boolean }) {
  return <>
    <label>Research Title <input name="title" defaultValue={value?.title} maxLength={500} dir="auto" required /></label>
    <label>Research Type <input name="researchType" defaultValue={value?.researchType} maxLength={100} dir="auto" required placeholder="e.g. Research article or field report…" /></label>
    <label>Author Name(s) <input name="author" defaultValue={value?.author} maxLength={240} dir="auto" required /></label>
    {showSummary && <label>Summary (Optional)<textarea name="summary" defaultValue={value?.summary ?? ""} rows={3} maxLength={2000} dir="auto" /></label>}
  </>;
}

export function metadata(fields: FormData, previousSummary?: string | null): ResearchMetadata {
  const summary = String(fields.get("summary") ?? "").trim();
  return {
    title: String(fields.get("title") ?? "").trim(),
    researchType: String(fields.get("researchType") ?? "").trim(),
    author: String(fields.get("author") ?? "").trim(),
    ...(fields.has("summary") && (summary || previousSummary) ? { summary } : {}),
  };
}

function researchStatus(item: ResearchSubmission) {
  if (item.decision === "approved") {
    if (item.publicationStatus === "archived") return "Archived";
    return item.publicId ? "Published" : "Publication unavailable";
  }
  if (item.decision === "rejected") return "Changes requested";
  switch (item.mediaStatus) {
    case "pending": return "Upload incomplete";
    case "quarantined": return "Queued for PDF Checks";
    case "processing": return "Scanning and Preparing Pages";
    case "approved": return item.pageCount > 0 ? "Awaiting admin review" : "PDF check failed";
    case "failed": return "PDF processing failed";
    case "rejected": return "PDF did not pass checks";
    case "archived": return "Upload expired";
  }
}

function errorText(error: unknown) {
  return error instanceof DashboardApiError && error.status === 429
    ? "Too many requests. Try again later. You can submit up to five attempts per 24 hours."
    : error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export function ResearchSubmissions({ dashboardView, initialReplacement }: {
  dashboardView?: "upload" | "submissions";
  initialReplacement?: ResearchSubmission;
}) {
  const showForm = dashboardView !== "submissions";
  const showList = dashboardView !== "upload";
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [replacement, setReplacement] = useState<(ResearchMetadata & Pick<ResearchSubmission, "id" | "feedback" | "canReusePdf"> & { pageCount?: number }) | null>(initialReplacement ?? null);
  const [list, setList] = useState<Awaited<ReturnType<typeof listResearchSubmissions>> | null>(null);
  const [listError, setListError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [fileError, setFileError] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");
  const { user } = useAuth();
  const currentPdf = replacement?.canReusePdf === true;
  const formTitle = useRef<HTMLHeadingElement>(null);
  const leaving = useUnsavedChanges(dirty);

  useEffect(() => {
    if (!showList) return;
    const controller = new AbortController();
    const stopAt = Date.now() + 120_000;
    let timer: number | undefined;
    function schedule() {
      if (Date.now() < stopAt) timer = window.setTimeout(() => {
        if (document.visibilityState === "visible") void load();
        else schedule();
      }, 5_000);
    }
    async function load() {
      try {
        const result = await listResearchSubmissions(offset, false, controller.signal);
        if (controller.signal.aborted) return;
        if (offset > 0 && result.items.length === 0) {
          setOffset(Math.max(0, offset - researchPageSize));
          return;
        }
        setList(result);
        if (result.items.some((item) => item.mediaStatus === "quarantined" || item.mediaStatus === "processing")) schedule();
      } catch (error) {
        if (!controller.signal.aborted) setListError(error);
      }
    }
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [offset, revision, showList]);

  function refresh() {
    setList(null);
    setListError(null);
    setRevision((current) => current + 1);
  }

  function paginate(nextOffset: number) {
    setList(null);
    setListError(null);
    setOffset(nextOffset);
  }

  async function run(action: () => Promise<void>, success: string, onSuccess?: () => void, onFailure?: () => void) {
    setBusy(true);
    setActionError(null);
    setNotice("");
    try {
      await action();
      setNotice(success);
      onSuccess?.();
      refresh();
    } catch (error) {
      setActionError(error);
      onFailure?.();
      // The reservation can succeed before a network or storage error. Reload so it can be recovered.
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const document = fields.get("document");
    const file = document instanceof File && document.name ? document : null;
    if ((!file && !currentPdf) || (file && (!/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf") ||
        file.size < 1 || file.size > researchFileLimit))) {
      setNotice("");
      setActionError(null);
      setFileError(true);
      form.querySelector<HTMLInputElement>("input[type=file]")?.focus();
      return;
    }
    const values = metadata(fields, replacement?.summary);
    let reservedId: string | undefined;
    const clearForm = () => {
      form.reset();
      setReplacement(null);
      setPreviewId(null);
      setOffset(0);
      setDirty(false);
    };
    if (!file) {
      if (replacement && currentPdf) void run(async () => { await resubmitResearchWithExistingPdf(replacement.id, values); },
        "Revision sent for review with the current PDF.", clearForm);
      return;
    }
    void run(() => uploadResearchPdf(values, file, replacement?.id, (id) => { reservedId = id; }),
      "PDF received. Checks run in the background.", clearForm, () => {
        if (!reservedId) return;
        setReplacement({ ...values, id: reservedId, feedback: replacement?.feedback ?? null });
        setOffset(0);
        setDirty(false);
      });
  }

  const sessionExpired = [listError, actionError].some((error) => error instanceof DashboardApiError && error.status === 401);
  const revisionSent = Boolean(initialReplacement && !showList && notice);
  const compact = dashboardView === "submissions";

  async function resume() {
    setCheckingSession(true);
    setSessionNotice("");
    try {
      const account = await getCurrentAccount();
      if (!account || account.id !== user?.id) {
        setSessionNotice("Sign in with the same account to continue this submission.");
        return;
      }
      setActionError(null);
      refresh();
    } catch {
      setSessionNotice("We couldn’t check your session. Check your connection and try again.");
    } finally {
      setCheckingSession(false);
    }
  }

  function actions(item: ResearchSubmission) {
    return <div className={controls.actions}>
      {item.publicId && <Link className={controls.button} href={`/research/${item.publicId}`}><BookOpen aria-hidden="true" />{compact ? "View" : "View Publication"}</Link>}
      {item.decision === null && item.mediaStatus === "pending" && <button
        className={controls.button} type="button" disabled={busy}
        onClick={() => void run(async () => { await confirmResearchUpload(item.id); }, "PDF received. Checks run in the background.")}
      ><Upload aria-hidden="true" />Check Existing Upload</button>}
      {compact && canReplaceResearchSubmission(item) && <Link className={controls.button}
        href={`/dashboard/research/new?revision=${encodeURIComponent(item.id)}`}>
        <FilePenLine aria-hidden="true" />{item.decision === "rejected" ? "Revise" : "Replace PDF"}
      </Link>}
      {showForm && canReplaceResearchSubmission(item) && <button
        className={controls.button} type="button" disabled={busy} onClick={() => leaving.requestDiscard(() => {
          setReplacement(item);
          setPreviewId(null);
          setNotice("");
          setActionError(null);
          setFileError(false);
          setDirty(false);
          requestAnimationFrame(() => formTitle.current?.focus());
        })}
      ><FilePenLine aria-hidden="true" />{item.decision === "rejected" ? "Revise Submission" : "Replace PDF"}</button>}
    </div>;
  }

  return <div className={styles.stack}>
    {sessionExpired && <EditorFeedback tone="error">
      <p>Your session expired. Sign in in a new tab, then return here to keep your work.</p>
      <div className={controls.actions}>
        <SessionSignInLink className={controls.primary} target="_blank" rel="noopener">Sign In in a New Tab</SessionSignInLink>
        <button className={controls.button} type="button" disabled={checkingSession} onClick={() => void resume()}>
          {checkingSession ? "Checking…" : "Resume After Sign-In"}
        </button>
      </div>
      {sessionNotice && <p role="status">{sessionNotice}</p>}
    </EditorFeedback>}
    {showForm && <section className={styles.panel} aria-labelledby="research-form-title">
      <h2 id="research-form-title" className={styles.formHeading} ref={formTitle} tabIndex={-1}>
        {revisionSent ? "Revision Sent" : replacement ? "Send a Revised Submission" : "Submit Research"}
      </h2>
      {!showList && notice && <EditorFeedback tone="success"><p>{notice} <Link href="/dashboard/research/submissions">Track it in My Submissions</Link></p></EditorFeedback>}
      {!showList && actionError !== null && !sessionExpired && <EditorFeedback tone="error"><p>{errorText(actionError)} <Link href="/dashboard/research/submissions">Open My Submissions</Link></p></EditorFeedback>}
      {replacement?.feedback && <div className={styles.feedbackNote}>
        <h3>Review Feedback</h3><p dir="auto">{replacement.feedback}</p>
      </div>}
      {replacement && currentPdf && <div className={styles.stack}>
        <div className={controls.actions}>
          <button className={controls.button} type="button" aria-expanded={previewId === replacement.id}
            aria-controls="retained-research-pdf" onClick={() => setPreviewId(previewId === replacement.id ? null : replacement.id)}>
            <BookOpen aria-hidden="true" />{previewId === replacement.id ? "Hide PDF Preview" : "Preview Current PDF"}
          </button>
        </div>
        <div id="retained-research-pdf" hidden={previewId !== replacement.id}>
          {previewId === replacement.id && <ResearchDocumentReader endpoint={ownResearchDocumentEndpoint(replacement.id)} pageCount={replacement.pageCount ?? 1} />}
        </div>
      </div>}
      {!revisionSent && <form key={replacement?.id ?? "new"} onSubmit={submit} autoComplete="off" onChange={() => setDirty(true)}>
        <fieldset className={styles.fields} disabled={busy || sessionExpired}>
          <MetadataFields value={replacement ?? undefined} showSummary={!replacement || Object.hasOwn(replacement, "summary")} />
          <label>{currentPdf ? "Replacement PDF (Optional)" : "PDF File"}
            <input name="document" type="file" accept=".pdf,application/pdf"
              aria-describedby={fileError ? "research-upload-error research-upload-limits" : "research-upload-limits"}
              aria-invalid={fileError || undefined} onChange={() => setFileError(false)} required={!currentPdf} />
          </label>
          {fileError && <p id="research-upload-error" className={styles.validation} role="alert">Choose a non-empty PDF up to 10&nbsp;MB.</p>}
          <p id="research-upload-limits" className={styles.hint}>{currentPdf && "Leave this blank to keep the current PDF. "}One PDF, up to 10&nbsp;MB and 50 pages. You can send up to 5 attempts per 24 hours.</p>
          <label className={styles.checkbox}><input name="publishPermission" type="checkbox" required />
            <span>I have permission to share this work and authorize Geo-Kurdistan to publish it for online reading.</span>
          </label>
          <p className={styles.hint}><Link href="/privacy#research-submissions" target="_blank" rel="noopener">How We Handle Research Submissions (Opens in a New Tab)</Link></p>
          <div className={controls.actions}>
            <button className={controls.primary} type="submit">{busy ? "Working…" : replacement ? "Resubmit for Review" : "Submit for Review"}</button>
            {replacement && initialReplacement && !showList && <Link className={controls.button} href="/dashboard/research/submissions">Cancel Revision</Link>}
            {replacement && !(initialReplacement && !showList) && <button className={controls.button} type="button" onClick={() => leaving.requestDiscard(() => {
              setReplacement(null);
              setPreviewId(null);
              setFileError(false);
              setDirty(false);
            })}>Cancel Revision</button>}
          </div>
        </fieldset>
      </form>}
    </section>}

    {showList && <section className={compact ? tableStyles.surface : styles.panel} aria-labelledby="research-submissions-title">
      <div className={compact ? tableStyles.resultsBar : styles.row}>
        <h2 id="research-submissions-title" className={compact ? tableStyles.submissionsHeading : undefined}>{compact ? "Upload Status" : "My Submissions"}</h2>
        <button className={controls.button} type="button" disabled={busy || (!list && !listError)} onClick={refresh}><RefreshCw aria-hidden="true" />Refresh Status</button>
      </div>
      {(notice || actionError !== null || listError !== null || sessionExpired || !list || list.items.length === 0) && <div className={compact ? tableStyles.message : styles.stack}>
      {notice && <EditorFeedback tone="success"><p>{notice}</p></EditorFeedback>}
      {actionError !== null && !sessionExpired && <EditorFeedback tone="error"><p>{errorText(actionError)}</p></EditorFeedback>}
      {listError !== null && !sessionExpired && <EditorFeedback tone="error"><p>{errorText(listError)}</p></EditorFeedback>}
      {!list && !listError && <p role="status">Loading submissions…</p>}
      {list?.items.length === 0 && <p>{"You haven’t submitted any research yet."}</p>}
      </div>}
      {compact && list && list.items.length > 0 && <table role="table" className={`${tableStyles.table} ${tableStyles.submissionsTable}`} aria-label="My submissions">
        <thead><tr><th scope="col">Submission</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Action</th></tr></thead>
        <tbody role="rowgroup">{list.items.map((item) => <tr role="row" key={item.id}>
          <th role="rowheader" scope="row" className={tableStyles.publication}>
            <CompactResearchTitle title={item.title} />
            <span className={tableStyles.secondary}><bdi>{item.researchType}</bdi> · <bdi>{item.author}</bdi></span>
            <SubmissionDetails item={item} />
          </th>
          <td role="cell"><span role="status" className={tableStyles.badge} data-status={item.publicId ? "published" : undefined}>{researchStatus(item)}</span></td>
          <td role="cell" className={tableStyles.updated}><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></td>
          <td role="cell" className={tableStyles.rowAction}>{actions(item)}</td>
        </tr>)}</tbody>
      </table>}
      {!compact && list && list.items.length > 0 && <ul className={styles.cards}>
        {list.items.map((item) => <li className={styles.card} key={item.id}>
          <div className={styles.row}>
            <h3 dir="auto">{item.title}</h3>
            <span className={styles.status} role="status">{researchStatus(item)}</span>
          </div>
          <p className={styles.byline}><bdi>{item.researchType}</bdi> · <bdi>{item.author}</bdi></p>
          <SubmissionDetails item={item} />
          {actions(item)}
        </li>)}
      </ul>}
      {list && (offset > 0 || list.hasMore) && <nav className={compact ? tableStyles.pagination : controls.actions} aria-label="Submission list pages">
        <button data-ui-action="pagination" data-ui-direction="previous" className={controls.button} type="button" disabled={offset === 0 || busy} onClick={() => paginate(offset - researchPageSize)}>Previous</button>
        <span>Page {offset / researchPageSize + 1}</span>
        <button data-ui-action="pagination" data-ui-direction="next" className={controls.button} type="button" disabled={!list.hasMore || busy} onClick={() => paginate(offset + researchPageSize)}>Next</button>
      </nav>}
    </section>}
    {leaving.pendingExit && <ConfirmationDialog title="Discard Unsaved Changes?" message="Your changes to this form will be lost." confirmLabel="Discard Changes" onConfirm={leaving.discardChanges} onCancel={leaving.keepEditing} />}
  </div>;
}

function SubmissionDetails({ item }: { item: ResearchSubmission }) {
  const rejected = !item.decision && item.mediaStatus === "rejected";
  const failed = !item.decision && item.mediaStatus === "failed";
  const pending = !item.decision && item.mediaStatus === "pending";
  const hasDetails = item.summary || item.feedback || rejected || failed;
  return <>
    {pending && <p className={styles.hint}>Check the existing upload if the transfer finished. If it stopped, replace the PDF.</p>}
    {hasDetails && <details className={tableStyles.submissionDetails}>
      <summary>{item.feedback ? "Review Feedback" : item.summary ? "Summary" : "PDF Check Details"}</summary>
      {item.feedback && <p className={styles.summaryText} dir="auto">{item.feedback}</p>}
      {item.summary && <p className={styles.summaryText} dir="auto">{item.summary}</p>}
      {rejected && <p>Choose a PDF that opens, is unencrypted, and meets the file limits.</p>}
      {failed && <p>Refresh to see if processing resumes, or upload a new copy.</p>}
    </details>}
  </>;
}
