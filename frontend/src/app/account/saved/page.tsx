import type { Metadata } from "next";
import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "../account.module.css";
import { SavedRecordsPanel } from "./saved-records-panel";

export const metadata: Metadata = { title: "Saved Records", robots: { index: false, follow: false } };

export default function SavedRecordsPage() {
  return <main className={styles.savedPage} id="main-content" tabIndex={-1}>
    <Link className={controls.button} href="/account">Back to Account</Link>
    <h1>Saved Records</h1>
    <SavedRecordsPanel />
  </main>;
}
