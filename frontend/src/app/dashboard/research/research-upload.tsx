"use client";

import { useEffect, useState } from "react";
import controls from "@/components/dashboard/editor-controls.module.css";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import { ResearchSubmissions } from "@/components/research-submissions";
import Link from "@/components/safe-link";
import { canReplaceResearchSubmission, getOwnResearchSubmission, type ResearchSubmission } from "@/lib/research-submissions-api";
import { ResearchHeader } from "./research-header";
import styles from "./research-dashboard.module.css";

export function ResearchUpload({ id, invalid }: { id: string | null; invalid: boolean }) {
  const [submission, setSubmission] = useState<ResearchSubmission>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    getOwnResearchSubmission(id, controller.signal)
      .then((item) => { if (!controller.signal.aborted) setSubmission(item); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, retry]);

  const unavailable = invalid || failed || (submission && !canReplaceResearchSubmission(submission));
  return <div className={styles.workspace}>
    <ResearchHeader section="upload" title={id ? "Revise Research" : undefined} />
    <div className={styles.editor}>
      {unavailable ? <div className={styles.message}>
        <EditorFeedback tone="error"><p>{submission ? "This submission is no longer available for revision." : "Couldn’t open this submission."}</p></EditorFeedback>
        <div className={controls.actions}>
          {failed && <button className={controls.button} type="button" onClick={() => { setFailed(false); setRetry((value) => value + 1); }}>Try Again</button>}
          <Link className={controls.button} href="/dashboard/research/submissions">My Submissions</Link>
        </div>
      </div> : id && !submission ? <p role="status">Loading submission…</p>
        : <ResearchSubmissions dashboardView="upload" initialReplacement={submission} />}
    </div>
  </div>;
}
