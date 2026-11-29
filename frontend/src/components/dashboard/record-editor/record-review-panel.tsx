"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  RotateCcw,
  Send,
  Upload,
} from "lucide-react";
import {
  DashboardApiError,
  type ScientificRecordDetail,
  type ScientificRecordStatus,
} from "@/lib/dashboard-api";
import {
  getRecordReadiness,
  publishRecord,
  requestRecordChanges,
  submitRecordForReview,
  unpublishRecord,
  type RecordReadiness,
} from "@/lib/record-publication-api";
import type { RecordWorkspaceSectionId } from "./record-workspace-nav";
import { ConfirmationDialog } from "../confirmation-dialog";
import { EditorFeedback } from "../editor-feedback";
import controls from "../editor-controls.module.css";
import styles from "./record-editor.module.css";

const issueSections: Record<string, RecordWorkspaceSectionId> = {
  translations: "record",
  classification: "record",
  attributes: "record",
  category: "record",
  evidence: "evidence",
  location: "optional",
  media: "evidence",
};

export function issueActionLabel(field: string, code: string): string {
  if (field === "media") {
    return [
      "primary_image_rights_required",
      "primary_image_alt_text_required",
    ].includes(code)
      ? "Fix main image"
      : "View files";
  }
  if (field === "evidence") return "View sources";
  if (field === "location") return "View location";
  return "Open section";
}

export function RecordReviewPanel({
  recordId,
  status,
  blocked,
  feedback,
  onRecordChanged,
  onSelectSection,
}: {
  recordId: string;
  status: ScientificRecordStatus;
  blocked: boolean;
  feedback: string;
  onRecordChanged: (record: ScientificRecordDetail, message: string, editPublished?: boolean) => void;
  onSelectSection?: (section: RecordWorkspaceSectionId) => void;
}) {
  const [checked, setReadiness] = useState<RecordReadiness | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [confirmation, setConfirmation] = useState<"publish" | "edit" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const readiness = checked?.status === status ? checked : null;

  useEffect(() => {
    let current = true;
    getRecordReadiness(recordId)
      .then((result) => {
        if (current) {
          if (result.status === status) setReadiness(result);
          else setLoadError("This record changed in another session. Reload the record to see its current status.");
        }
      })
      .catch((cause) => {
        if (current)
          setLoadError(cause instanceof DashboardApiError ? cause.message : "Readiness could not be checked.");
      });
    return () => {
      current = false;
    };
  }, [recordId, status, retry]);

  async function run(action: () => Promise<ScientificRecordDetail>, message: string, editPublished = false) {
    if (busy || blocked) return;
    setBusy(true);
    setActionError(null);
    try {
      const updated = await action();
      setReason("");
      onRecordChanged(updated, message, editPublished);
      if (!editPublished) requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    } catch (cause) {
      setActionError(cause instanceof DashboardApiError ? cause.message : "The record could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={styles.reviewPanel}
      aria-labelledby="record-review-title"
    >
      <div className={styles.reviewHeading}>
        <h2 id="record-review-title" tabIndex={-1} ref={heading}>Review and publish</h2>
        {readiness && (
          <span
            className={
              readiness.issues.length === 0
                ? styles.reviewReady
                : styles.reviewNeedsWork
            }
          >
            {readiness.issues.length === 0 ? (
              <CheckCircle2 aria-hidden="true" />
            ) : (
              <CircleAlert aria-hidden="true" />
            )}
            {readiness.issues.length === 0
              ? "Checks passed"
              : `${readiness.issues.length} to resolve`}
          </span>
        )}
      </div>

      {!readiness && !loadError && <EditorFeedback>Checking readiness…</EditorFeedback>}
      {loadError && (
        <>
          <EditorFeedback tone="error">{loadError}</EditorFeedback>
          <div><button type="button" className={controls.button} onClick={() => {
            setLoadError(null);
            setRetry((value) => value + 1);
          }}>Check again</button></div>
        </>
      )}
      {blocked && (
        <EditorFeedback tone="warning">
          <p>Save your record changes before updating its review status.</p>
          {onSelectSection && <button type="button" className={controls.button} onClick={() => onSelectSection("record")}>Open record</button>}
        </EditorFeedback>
      )}

      {readiness && readiness.issues.length > 0 && (
        <ul className={styles.reviewChecklist}>
          {readiness.issues.map((issue) => {
            const section =
              issue.field === "reviewer"
                ? undefined
                : (issueSections[issue.field] ?? "record");
            return (
              <li key={`${issue.field}:${issue.code}`}>
                <CircleAlert aria-hidden="true" />
                <span>{issue.message}</span>
                {section && onSelectSection && status === "draft" && (
                  <button
                    type="button"
                    className={controls.button}
                    onClick={() => onSelectSection(section)}
                  >
                    {issueActionLabel(issue.field, issue.code)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {readiness && status === "draft" && (
        <div className={styles.reviewActions}>
          <p>Submit the draft when the checks pass.</p>
          <button
            type="button"
            className={controls.primary}
            disabled={!readiness.readyForReview || busy || blocked}
            onClick={() => void run(() => submitRecordForReview(recordId), "Record submitted for review.")}
          >
            <Send aria-hidden="true" /> {busy ? "Updating record…" : "Submit for review"}
          </button>
        </div>
      )}

      {readiness && status === "in_review" && (
        <div className={styles.reviewDecisions}>
          <div className={controls.actions}>
            <button
              type="button"
              className={controls.primary}
              disabled={!readiness.publishableByCurrentUser || busy || blocked}
              onClick={() => setConfirmation("publish")}
            >
              <Upload aria-hidden="true" /> {busy ? "Updating record…" : "Publish record"}
            </button>
          </div>
          <details className={styles.returnReview}>
            <summary className={controls.button}>Return for changes</summary>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (reason.trim().length >= 2)
                  void run(() => requestRecordChanges(recordId, reason.trim()), "Record returned to draft.");
              }}
            >
              <label htmlFor="review-change-reason">What needs to change?</label>
              <textarea
                id="review-change-reason"
                name="reason"
                value={reason}
                maxLength={500}
                rows={2}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Explain what needs attention…"
              />
              <button
                type="submit"
                className={controls.button}
                disabled={reason.trim().length < 2 || busy || blocked}
              >
                <RotateCcw aria-hidden="true" /> Return to draft
              </button>
            </form>
          </details>
        </div>
      )}

      {readiness && status === "published" && (
        <div className={styles.reviewActions}>
          <p>
            Editing returns this record to draft and temporarily hides it from
            visitors. No content is deleted, and you can publish it again after
            correcting it.
          </p>
          <button
            type="button"
            className={controls.button}
            disabled={busy || blocked}
            onClick={() => setConfirmation("edit")}
          >
            <RotateCcw aria-hidden="true" /> Edit published record
          </button>
        </div>
      )}
      {actionError && <EditorFeedback tone="error">{actionError}</EditorFeedback>}
      {feedback && !actionError && !busy && <EditorFeedback tone="success">{feedback}</EditorFeedback>}
      {confirmation && <ConfirmationDialog
        title={confirmation === "publish" ? "Publish this record?" : "Edit this published record?"}
        message={confirmation === "publish"
          ? "Visitors will be able to see this record if publication succeeds."
          : "The record returns to draft and is hidden from visitors until you publish it again."}
        confirmLabel={confirmation === "publish" ? "Publish record" : "Edit published record"}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          setConfirmation(null);
          if (confirmation === "publish" && readiness?.publishableByCurrentUser) {
            void run(() => publishRecord(recordId), "Record published.");
          } else if (confirmation === "edit") {
            void run(() => unpublishRecord(recordId), "The record is back in draft. You can edit it now.", true);
          }
        }}
      />}
    </section>
  );
}
