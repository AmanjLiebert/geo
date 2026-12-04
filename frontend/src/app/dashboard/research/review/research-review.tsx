"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, CheckCircle2, FileSearch, MessageSquare } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { ConfirmationDialog } from "@/components/dashboard/confirmation-dialog";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import { useUnsavedChanges } from "@/components/dashboard/use-unsaved-changes";
import controls from "@/components/dashboard/editor-controls.module.css";
import Link from "@/components/safe-link";
import { SessionSignInLink } from "@/components/session-sign-in-link";
import { ResearchDocumentReader } from "@/components/research-document-reader";
import { MetadataFields, metadata } from "@/components/research-submissions";
import fields from "@/components/research-workspace.module.css";
import { DashboardApiError } from "@/lib/dashboard-api";
import { decideResearch, getResearchReview, reviewDocumentEndpoint, type ResearchMetadata, type ResearchSubmission } from "@/lib/research-submissions-api";
import { CompactResearchTitle } from "../compact-research-title";
import styles from "../research-dashboard.module.css";

export function ResearchReview({ id, backHref }: { id: string; backHref: string }) {
  const { user } = useAuth();
  return <div className={styles.workspace}>
    <header className={styles.reviewHeader}>
      <h1><FileSearch aria-hidden="true" />Review Submission</h1>
      <Link className={controls.button} href={backHref}><ArrowLeft aria-hidden="true" />Back to Review Queue</Link>
    </header>
    {user?.role === "admin" ? <ReviewContent key={id} id={id} backHref={backHref} />
      : <EditorFeedback tone="warning"><p>Administrators can review submissions.</p></EditorFeedback>}
  </div>;
}

function ReviewContent({ id, backHref }: { id: string; backHref: string }) {
  const [item, setItem] = useState<ResearchSubmission | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [decisionError, setDecisionError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedbackMode, setFeedbackMode] = useState(false);
  const [outcome, setOutcome] = useState<"approve" | "reject" | null>(null);
  const leaving = useUnsavedChanges(dirty);

  useEffect(() => {
    const controller = new AbortController();
    getResearchReview(id, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setItem(data); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setLoadError(error); });
    return () => controller.abort();
  }, [id, retry]);

  async function submit(action: "approve" | "reject", input: ResearchMetadata | { feedback: string }) {
    setDecisionError(null);
    setBusy(true);
    try {
      await decideResearch(id, action, input);
      setDirty(false);
      setOutcome(action);
      if (action === "reject" && "feedback" in input) {
        setItem((current) => current && { ...current, decision: "rejected", feedback: input.feedback });
      }
    } catch (error) {
      setDecisionError(error);
    } finally {
      setBusy(false);
    }
  }

  if (outcome === "approve") return <section className={`${styles.surface} ${styles.message}`}>
    <EditorFeedback tone="success"><p>Research published.</p></EditorFeedback>
    <Link className={controls.primary} href={backHref}><ArrowLeft aria-hidden="true" />Return to Queue</Link>
  </section>;

  if (loadError !== null) {
    const status = loadError instanceof DashboardApiError ? loadError.status : 0;
    const message = status === 404 ? "This submission is no longer waiting for review." : status === 403 ? "You don’t have permission to open this review." : "Couldn’t load the submission.";
    return <section className={`${styles.surface} ${styles.message}`}>
      <EditorFeedback tone="error"><p>{message}</p></EditorFeedback>
      {status === 401 ? <SessionSignInLink className={controls.button}>Sign In Again</SessionSignInLink>
        : status !== 404 && status !== 403 && <button className={controls.button} type="button" onClick={() => { setLoadError(null); setRetry((value) => value + 1); }}>Try Again</button>}
    </section>;
  }

  if (!item) return <p role="status">Loading submission…</p>;
  const returned = item.decision === "rejected";

  return <>
    <a className={`${controls.button} ${styles.reviewJump}`} href="#review-decision"><ArrowDown aria-hidden="true" />{returned ? "Go to Feedback" : "Go to Decision"}</a>
    <div className={styles.reviewLayout}>
      <ResearchDocumentReader endpoint={reviewDocumentEndpoint(item.id)} pageCount={item.pageCount} />
      <section className={`${fields.panel} ${styles.reviewDecision}`} id="review-decision" tabIndex={-1} aria-labelledby="review-title">
        <h2 id="review-title"><CompactResearchTitle title={item.title} /></h2>
        <dl className={styles.details}>
          <div><dt>Research Author</dt><dd dir="auto">{item.author}</dd></div>
          <div><dt>Submitted By</dt><dd>
            <bdi>{item.submitter?.name || item.submitter?.email || "Account unavailable"}</bdi>
            {item.submitter?.name && item.submitter.email && <span className={styles.secondary}><bdi>{item.submitter.email}</bdi></span>}
          </dd></div>
        </dl>
        {returned ? <>
          <EditorFeedback tone={outcome === "reject" ? "success" : "warning"}>
            <p>Changes requested. The submitter can see your feedback.</p>
          </EditorFeedback>
          {item.feedback && <div><h3>Review Feedback</h3><p className={fields.summaryText} dir="auto">{item.feedback}</p></div>}
        </> : <>
          <div className={controls.actions}>
            <button data-ui-action="utility" type="button" className={controls.button} aria-pressed={!feedbackMode} disabled={busy} onClick={() => setFeedbackMode(false)}>Publication Details</button>
            <button data-ui-action="utility" type="button" className={controls.button} aria-pressed={feedbackMode} disabled={busy} onClick={() => setFeedbackMode(true)}>Revision Feedback</button>
          </div>
          {decisionError !== null && <EditorFeedback tone="error"><p>{decisionError instanceof Error ? decisionError.message : "Couldn’t save the decision. Try again."}</p></EditorFeedback>}
          <form autoComplete="off" hidden={feedbackMode} onChange={() => setDirty(true)} onSubmit={(event) => {
            event.preventDefault();
            void submit("approve", metadata(new FormData(event.currentTarget), item.summary));
          }}>
            <fieldset className={fields.fields} disabled={busy}>
              <MetadataFields value={item} showSummary={Object.hasOwn(item, "summary")} />
              <label className={fields.checkbox}><input name="publicationChecksComplete" type="checkbox" required />
                <span>I checked the PDF for publication rights, private information, and restricted locations.</span>
              </label>
              <button className={controls.primary} type="submit"><CheckCircle2 aria-hidden="true" />{busy ? "Publishing…" : "Approve and Publish"}</button>
            </fieldset>
          </form>
          <form autoComplete="off" hidden={!feedbackMode} onChange={() => setDirty(true)} onSubmit={(event) => {
            event.preventDefault();
            void submit("reject", { feedback: String(new FormData(event.currentTarget).get("feedback") ?? "").trim() });
          }}>
            <fieldset className={fields.fields} disabled={busy}>
              <label>Feedback for the Submitter<textarea name="feedback" rows={5} maxLength={2000} dir="auto" required /></label>
              <button className={controls.primary} type="submit"><MessageSquare aria-hidden="true" />{busy ? "Sending…" : "Send Feedback"}</button>
            </fieldset>
          </form>
        </>}
      </section>
    </div>
    {leaving.pendingExit && <ConfirmationDialog title="Discard Unsaved Changes?" message="Your review edits will be lost." confirmLabel="Discard Changes" onConfirm={leaving.discardChanges} onCancel={leaving.keepEditing} />}
  </>;
}
