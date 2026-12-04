import type { Metadata } from "next";
import Link from "@/components/safe-link";
import { ResearchSubmissionAccount } from "@/components/research-submission-account";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "@/components/research-workspace.module.css";

export const metadata: Metadata = { title: "Submit Research", robots: { index: false, follow: true } };

export default function SubmitResearchPage() {
  return <main id="main-content" tabIndex={-1} className={`${styles.public} ${styles.formPage} ${styles.stack}`}>
    <nav className={controls.actions} aria-label="Research navigation">
      <Link className={controls.button} href="/research">Research Library</Link>
    </nav>
    <header className={styles.publicHeader}>
      <h1>Research Submissions</h1>
      <p>Submit a PDF for review, track its status, and see any feedback from an administrator.</p>
    </header>
    <ResearchSubmissionAccount />
  </main>;
}
