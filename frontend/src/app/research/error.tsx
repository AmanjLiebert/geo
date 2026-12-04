"use client";

import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "@/components/research-workspace.module.css";

export default function ResearchError({ reset }: { reset: () => void }) {
  return <main id="main-content" tabIndex={-1} className={`${styles.public} ${styles.stack}`}>
    <h1>Research Is Temporarily Unavailable</h1>
    <p role="alert">Check your connection and try again.</p>
    <div className={controls.actions}>
      <button className={controls.primary} type="button" onClick={reset}>Try Again</button>
      <Link className={controls.button} href="/research">Research Library</Link>
    </div>
  </main>;
}
