import { ResearchSubmissions } from "@/components/research-submissions";
import { ResearchHeader } from "../research-header";
import styles from "../research-dashboard.module.css";

export default function ResearchSubmissionsPage() {
  return <div className={styles.workspace}>
    <ResearchHeader section="submissions" />
    <ResearchSubmissions dashboardView="submissions" />
  </div>;
}
