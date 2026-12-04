"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { accountSignInHref } from "@/lib/account-return";
import { DashboardApiError } from "@/lib/dashboard-api";
import { savedRecord } from "@/lib/saved-records-api";
import { useAuth } from "./auth-provider";
import Link from "./safe-link";
import controls from "./dashboard/editor-controls.module.css";

export function SavedRecordButton({ publicId, returnTo }: { publicId: string; returnTo: string }) {
  const { user, loading } = useAuth();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [message, setMessage] = useState("");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void savedRecord(publicId, "GET", controller.signal).then(
      (result) => { if (!controller.signal.aborted) setSaved(result.saved); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof DashboardApiError && error.status === 401) setExpired(true);
        else setMessage("Saved status is unavailable. Refresh the page to try again.");
      },
    );
    return () => controller.abort();
  }, [publicId, userId]);

  async function toggle() {
    if (busy || saved === null) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await savedRecord(publicId, saved ? "DELETE" : "PUT");
      setSaved(result.saved);
      setMessage(result.saved ? "Added to Saved Records." : "Removed from Saved Records.");
    } catch (error) {
      if (error instanceof DashboardApiError && error.status === 401) setExpired(true);
      else setMessage("Couldn’t update Saved Records. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;
  if (!user || expired) return <Link className={controls.button} href={accountSignInHref(returnTo)}>
    <Bookmark aria-hidden="true" />{expired ? "Sign In to Save" : "Save for Later"}
  </Link>;

  return <div>
    <button type="button" className={controls.button} disabled={busy || saved === null} onClick={() => void toggle()}>
      {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
      {busy ? "Updating…" : saved ? "Remove Saved Record" : "Save for Later"}
    </button>
    <p role="status">{message}</p>
  </div>;
}
