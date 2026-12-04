"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, ArrowLeft, BookOpen, Save } from "lucide-react";
import { ConfirmationDialog } from "@/components/dashboard/confirmation-dialog";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import { formatResearchStatus } from "@/components/dashboard/dashboard-list-utils";
import { useUnsavedChanges } from "@/components/dashboard/use-unsaved-changes";
import controls from "@/components/dashboard/editor-controls.module.css";
import { MetadataFields, metadata } from "@/components/research-submissions";
import researchStyles from "@/components/research-workspace.module.css";
import Link from "@/components/safe-link";
import { SessionSignInLink } from "@/components/session-sign-in-link";
import { DashboardApiError } from "@/lib/dashboard-api";
import { changeResearchLifecycle, getManagedResearch, saveManagedResearch, type ManagedResearch } from "@/lib/research-library-api";
import { ResearchHeader } from "./research-header";
import styles from "./research-dashboard.module.css";

export function ResearchEditor({ id, backHref, archived }: { id: string | null; backHref: string; archived: boolean }) {
  const [item, setItem] = useState<ManagedResearch | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<"archive" | "restore" | null>(null);
  const leaving = useUnsavedChanges(dirty);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    getManagedResearch(id, controller.signal)
      .then((item) => { if (!controller.signal.aborted) setItem(item); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setError(error); });
    return () => controller.abort();
  }, [id, revision]);

  function reload() {
    setItem(null);
    setError(null);
    setNotice("");
    setDirty(false);
    setRevision((value) => value + 1);
  }

  async function run(action: () => Promise<ManagedResearch>, success: string) {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      setItem(await action());
      setDirty(false);
      setNotice(success);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item) return;
    const values = metadata(new FormData(event.currentTarget), item.summary);
    void run(() => saveManagedResearch(item.id, item.version, values), "Research details saved.");
  }

  function applyLifecycle() {
    const action = confirmation;
    setConfirmation(null);
    if (!action || !item) return;
    void run(async () => { await changeResearchLifecycle(item.id, item.version, action); return getManagedResearch(item.id); },
      action === "archive" ? "Publication archived. You can restore it from the archive." : "Publication restored.");
  }

  return <div className={styles.workspace}>
    <ResearchHeader section={archived ? "archives" : "library"} title={item?.canManage ? "Manage Research" : "Research Details"} />
    <div className={controls.actions}><Link className={controls.button} href={backHref}><ArrowLeft aria-hidden="true" />Back to {archived ? "Archive" : "Results"}</Link></div>
    {!id && <EditorFeedback tone="error"><p>Open a publication from the research library to see its details.</p></EditorFeedback>}
    {id && !item && error === null && <p role="status">Loading publication…</p>}
    {error !== null && <div className={researchStyles.stack}>
      <EditorFeedback tone="error"><p>{error instanceof DashboardApiError && error.status === 404 ? "This publication could not be found." : error instanceof Error ? error.message : "The request failed. Try again."}</p></EditorFeedback>
      <div className={controls.actions}>
        {error instanceof DashboardApiError && error.status === 401 ? <SessionSignInLink className={controls.button}>Sign In Again</SessionSignInLink>
          : <button type="button" className={controls.button} onClick={() => leaving.requestDiscard(reload)}>Reload Publication</button>}
      </div>
    </div>}
    {notice && <EditorFeedback tone="success"><p>{notice}</p></EditorFeedback>}
    {item && <div className={`${styles.editor} ${researchStyles.stack}`}>
      <section className={researchStyles.panel} aria-labelledby="publication-editor-title">
        <div className={researchStyles.row}>
          <h2 id="publication-editor-title" dir="auto">{item.title || "Untitled publication"}</h2>
          <span className={styles.badge} data-status={item.status}>{formatResearchStatus(item.status)}</span>
        </div>
        {item.canManage && item.status !== "archived" ? <form onSubmit={save} onChange={() => setDirty(true)} autoComplete="off" key={item.version}>
          <fieldset className={researchStyles.fields} disabled={busy}>
            <MetadataFields value={{ title: item.title ?? "", researchType: item.researchType ?? "", author: item.author ?? "", summary: item.summary }} />
            {item.status === "published" && <p className={researchStyles.hint}>Saved corrections appear on the published listing.</p>}
            <div className={controls.actions}><button className={controls.primary} type="submit" disabled={!dirty || busy}><Save aria-hidden="true" />{busy ? "Saving…" : "Save Details"}</button></div>
          </fieldset>
        </form> : <dl className={styles.details}>
          <div><dt>Research Type</dt><dd dir="auto">{item.researchType ?? "—"}</dd></div>
          <div><dt>Author</dt><dd dir="auto">{item.author ?? "—"}</dd></div>
          {item.summary && <div><dt>Summary</dt><dd className={researchStyles.summaryText} dir="auto">{item.summary}</dd></div>}
          {item.doi && <div><dt>DOI</dt><dd>{item.doi}</dd></div>}
        </dl>}
        {item.publicId && <div className={controls.actions}><Link className={controls.button} href={`/research/${item.publicId}`}><BookOpen aria-hidden="true" />View Public Publication</Link></div>}
      </section>
      {item.canManage && <section className={researchStyles.panel} aria-labelledby="research-visibility-title">
        <h2 id="research-visibility-title">Publication Visibility</h2>
        <p>{item.status === "archived" ? "Restore the publication to its previous status." : "Archive this publication to remove it from the active library and withdraw public access."}</p>
        <div className={controls.actions}><button className={item.status === "archived" ? controls.button : controls.danger} type="button" disabled={busy}
          onClick={() => leaving.requestDiscard(() => setConfirmation(item.status === "archived" ? "restore" : "archive"))}>
          {item.status === "archived" ? <><ArchiveRestore aria-hidden="true" />Restore Publication</> : <><Archive aria-hidden="true" />Archive Publication</>}
        </button></div>
      </section>}
    </div>}
    {leaving.pendingExit && <ConfirmationDialog title="Discard Unsaved Changes?" message="Your edits will be lost." confirmLabel="Discard Changes" onConfirm={leaving.discardChanges} onCancel={leaving.keepEditing} />}
    {confirmation && <ConfirmationDialog title={confirmation === "archive" ? "Archive Publication?" : "Restore Publication?"}
      message={confirmation === "archive" ? "It will move to the archive. The PDF, references, and revision history will be kept." : "If it was published before archiving, it will become public again once its document and permissions pass the publication checks."}
      confirmLabel={confirmation === "archive" ? "Archive Publication" : "Restore Publication"}
      onConfirm={applyLifecycle} onCancel={() => setConfirmation(null)} />}
  </div>;
}
