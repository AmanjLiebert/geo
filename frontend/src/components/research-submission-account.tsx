"use client";

import { useAuth } from "@/components/auth-provider";
import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import { accountSignInHref } from "@/lib/account-return";
import { ResearchSubmissions } from "./research-submissions";
import styles from "./research-workspace.module.css";

export function ResearchSubmissionAccount() {
  const { user, loading, status, refreshing, refresh } = useAuth();
  if (loading) return <p role="status">Checking your session…</p>;
  if (!user && status === "unavailable") return <section className={styles.panel}>
    <h2>We Couldn’t Check Your Session</h2>
    <p role="status">Check your connection and try again to access your submissions.</p>
    <button className={controls.primary} type="button" disabled={refreshing} onClick={() => void refresh()}>
      {refreshing ? "Checking…" : "Try Again"}
    </button>
  </section>;
  if (!user) return <section className={styles.panel}>
    <h2>Sign In to Submit Research</h2>
    <p>A registered account lets you track your submission and respond to feedback.</p>
    <div className={controls.actions}>
      <Link className={controls.primary} href={accountSignInHref("/research/submit")}>Sign In</Link>
    </div>
  </section>;
  return <ResearchSubmissions key={user.id} />;
}
