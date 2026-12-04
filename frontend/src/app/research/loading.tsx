import styles from "@/components/research-workspace.module.css";

export default function LoadingResearch() {
  return <main id="main-content" tabIndex={-1} className={styles.public}>
    <p role="status">Loading research…</p>
  </main>;
}
