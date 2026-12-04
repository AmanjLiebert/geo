"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import controls from "@/components/dashboard/editor-controls.module.css";
import Link from "@/components/safe-link";
import { accountSignInHref } from "@/lib/account-return";
import { DashboardApiError } from "@/lib/dashboard-api";
import { listSavedRecords, savedRecord, type SavedRecord } from "@/lib/saved-records-api";
import styles from "../account.module.css";

export function SavedRecordsPanel() {
  const { user, loading, status, refresh, refreshing } = useAuth();
  if (loading) return <p role="status">Checking your session…</p>;
  if (!user && status === "unavailable") return <div>
    <p role="status">Your session couldn’t be checked. Check your connection and try again.</p>
    <button className={controls.button} type="button" onClick={() => void refresh()} disabled={refreshing}>
      {refreshing ? "Checking…" : "Try Again"}
    </button>
  </div>;
  return user ? <SavedList key={user.id} /> : <SignIn />;
}

function SignIn() {
  return <Link className={controls.primary} href={accountSignInHref("/account/saved")}>Sign In to View Saved Records</Link>;
}

function SavedList() {
  const [records, setRecords] = useState<SavedRecord[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [expired, setExpired] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void listSavedRecords(controller.signal).then(
      ({ items }) => { if (!controller.signal.aborted) setRecords(items); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof DashboardApiError && error.status === 401) setExpired(true);
        else setFailed(true);
      },
    );
    return () => controller.abort();
  }, [retry]);

  async function remove(item: SavedRecord) {
    if (pending) return;
    setPending(item.stableId);
    setFeedback("");
    try {
      await savedRecord(item.stableId, "DELETE");
      setRecords((current) => current?.filter((record) => record.stableId !== item.stableId) ?? []);
      setFeedback("Record removed from your saved list.");
    } catch (error) {
      if (error instanceof DashboardApiError && error.status === 401) setExpired(true);
      else setFeedback("The record couldn’t be removed. Try again.");
    } finally {
      setPending(null);
    }
  }

  if (expired) return <SignIn />;
  if (failed) return <div>
    <p role="alert">We couldn’t load your saved records.</p>
    <button className={controls.button} type="button" onClick={() => { setFailed(false); setRetry((value) => value + 1); }}>Try Again</button>
  </div>;
  if (!records) return <p role="status">Loading saved records…</p>;
  return <>
    {feedback && <p role="status">{feedback}</p>}
    {records.length === 0 ? <div>
      <p>No published records are currently in your saved list.</p>
      <Link className={controls.primary} href="/explore">Explore Collections</Link>
    </div> : <ul className={styles.savedRecords}>
      {records.map((item) => <li key={item.stableId}>
        <Link className={controls.button} href={`/explore/${encodeURIComponent(item.categorySlug)}/${encodeURIComponent(item.slug ?? item.stableId)}`} dir="auto">
          {item.title ?? "Geological Record"}
        </Link>
        <button className={controls.button} type="button" aria-label={`Remove ${item.title ?? "record"} from Saved Records`} disabled={pending !== null}
          onClick={() => void remove(item)}>{pending === item.stableId ? "Removing…" : "Remove"}</button>
      </li>)}
    </ul>}
  </>;
}
