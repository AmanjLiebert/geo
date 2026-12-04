"use client";

import { ChevronDown, EyeOff, MapPinned, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "@/components/safe-link";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ConfirmationDialog } from "@/components/dashboard/confirmation-dialog";
import controls from "@/components/dashboard/editor-controls.module.css";
import listStyles from "@/components/dashboard/dashboard-list.module.css";
import { hideMapEntry, listMapEntries, mapEntriesPageSize, type ManagedMapEntry, type MapEntryStatus, type MapList } from "@/lib/visitor-map-api";
import { MapEntryEditor } from "./map-entry-editor";
import styles from "./page.module.css";

function entryStatus(entry: ManagedMapEntry) {
  if (entry.visible) return "On Visitor Map";
  if (entry.published) return "Source Unavailable";
  if (["failed", "rejected", "archived"].includes(entry.mediaStatus ?? "")) return "File Unavailable";
  if (entry.mediaStatus && entry.mediaStatus !== "approved") return "Processing File";
  return "Draft";
}

export function MapWorkspace({ query, status, page }: { query: string; status?: MapEntryStatus; page: number }) {
  const [editing, setEditing] = useState<ManagedMapEntry | "new" | null>(null);
  const [entries, setEntries] = useState<MapList<ManagedMapEntry> | null>(null);
  const offset = (page - 1) * mapEntriesPageSize;
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [hiding, setHiding] = useState<string | null>(null);
  const [confirmHide, setConfirmHide] = useState<ManagedMapEntry | null>(null);
  const pendingFiles = entries?.items.some((entry) => ["pending", "quarantined", "processing"].includes(entry.mediaStatus ?? ""));

  useEffect(() => {
    let current = true;
    void listMapEntries(offset, query, status).then(
      (result) => { if (current) { setEntries(result); setError(""); setLoading(false); } },
      (reason: Error) => { if (current) { setEntries(null); setError(reason.message); setLoading(false); } },
    );
    return () => { current = false; };
  }, [offset, query, revision, status]);

  useEffect(() => {
    if (editing || loading || !pendingFiles) return;
    const timer = window.setTimeout(() => setRevision((value) => value + 1), 5000);
    return () => window.clearTimeout(timer);
  }, [editing, loading, pendingFiles, revision]);

  function refresh() {
    setLoading(true);
    setRevision((value) => value + 1);
  }

  function pageHref(nextPage: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (nextPage > 1) params.set("page", String(nextPage));
    return params.size ? `/dashboard/map?${params}` : "/dashboard/map";
  }

  async function hide(entry: ManagedMapEntry) {
    setHiding(entry.id);
    setMessage("");
    setError("");
    try {
      await hideMapEntry(entry.id);
      setMessage("Entry removed from the visitor map. You can publish it again from its draft.");
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The entry could not be hidden.");
    } finally { setHiding(null); }
  }

  return <div className={styles.workspace}>
    <DashboardPageHeader title="Map" icon={MapPinned} description="Add field content and manage what visitors see." action={
      editing ? undefined : <button type="button" data-ui-action="primary" onClick={() => { setMessage(""); setEditing("new"); }}>
        <Plus size={18} aria-hidden="true" /> Add to Map
      </button>
    } />
    <p aria-live="polite" role="status">{message}</p>
    {editing ? <MapEntryEditor key={editing === "new" ? "new" : editing.id} entry={editing === "new" ? undefined : editing}
      onCancel={() => setEditing(null)} onSaved={(published) => {
        setEditing(null);
        setMessage(published ? "Published on the visitor map." : "Map draft saved.");
        refresh();
      }} /> : <>
      <div className={listStyles.filterBar}>
        <form action="/dashboard/map" method="get" className={styles.tools}>
          <label htmlFor="map-entry-search">Find a Map Entry
            <input type="search" id="map-entry-search" name="q" defaultValue={query} maxLength={120} autoComplete="off" placeholder="Place or record name…" />
          </label>
          <div className={styles.statusFilter}>
            <label htmlFor="map-status">Status</label>
            <select id="map-status" name="status" defaultValue={status ?? ""}>
              <option value="">All Entries</option>
              <option value="published">On Visitor Map</option>
              <option value="draft">Drafts</option>
              <option value="unavailable">Source Unavailable</option>
            </select>
          </div>
          <button type="submit" data-ui-action="primary">Apply Filters</button>
          {(query || status) && <Link href="/dashboard/map" data-ui-action="secondary">Clear Filters</Link>}
        </form>
        <div className={styles.actions}>
          {(pendingFiles || error) && <button type="button" data-ui-action="secondary" onClick={refresh} disabled={loading}>Refresh Status</button>}
          <Link href="/maps" data-ui-action="secondary">View Visitor Map</Link>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading ? <p role="status">Loading map entries…</p> : entries && (
        <>
          {entries.items.length ? <section className={styles.entryList} aria-label="Map entries">
            <div className={styles.entryHead} aria-hidden="true"><span>Place</span><span>Source</span><span>Status</span><span>Actions</span></div>
            <ul aria-label="Map entries">
            {entries.items.map((entry) => <li key={entry.id} className={styles.entryRow}>
                <h2 dir="auto" className={listStyles.itemTitle}>{entry.placeName}</h2>
              <p dir="auto" className={styles.entryContext}>{entry.recordTitle ?? entry.filename ?? "Field upload"}</p>
              <span className={`${listStyles.badge} ${entry.visible ? listStyles.statusPublished : listStyles.statusDraft}`}>{entryStatus(entry)}</span>
              <div className={styles.rowActions}>
                <button type="button" data-ui-action="secondary" onClick={() => { setMessage(""); setEditing(entry); }} aria-label={`Edit ${entry.placeName}`}>Edit</button>
                {entry.published && <details className={styles.entryActions}>
                  <summary data-ui-action="disclosure">More Actions <ChevronDown size={16} aria-hidden="true" /></summary>
                  <button type="button" className={controls.danger} disabled={hiding !== null} onClick={() => setConfirmHide(entry)}
                    aria-label={`Hide from Visitor Map — ${entry.placeName}`}><EyeOff aria-hidden="true" />{hiding === entry.id ? "Hiding…" : "Hide from Visitor Map"}</button>
                </details>}
              </div>
            </li>)}
            </ul>
          </section> : <div className={listStyles.emptyState}>
            <h2 className={listStyles.emptyStateTitle}>{query || status ? "No Matching Entries" : "No Map Entries"}</h2>
            <p className={listStyles.emptyStateText}>{offset ? "Go back to see earlier entries." : query || status ? "Try another name or status." : "Use Add to Map to feature a record, photo, video, or field document."}</p>
          </div>}
          {(entries.items.length > 0 || offset > 0) && <nav aria-label="Map management pages" className={styles.pagination}>
            <span>{entries.items.length ? `Showing ${offset + 1}–${offset + entries.items.length}` : `Page ${page}`}</span>
            <div className={styles.actions}>
              {page > 1 && <Link data-ui-direction="previous" href={pageHref(page - 1)} data-ui-action="pagination">Previous</Link>}
              {entries.hasMore && offset + mapEntriesPageSize <= 1_000_000 && <Link data-ui-direction="next" href={pageHref(page + 1)} data-ui-action="pagination">Next</Link>}
            </div>
          </nav>}
        </>
      )}
    </>}
    {confirmHide && <ConfirmationDialog title="Hide This Map Entry?"
      message={`Visitors will stop seeing “${confirmHide.placeName}.” You can publish it again from its draft.`}
      confirmLabel="Hide from Visitor Map" tone="danger" onCancel={() => setConfirmHide(null)}
      onConfirm={() => { setConfirmHide(null); void hide(confirmHide); }} />}
  </div>;
}
