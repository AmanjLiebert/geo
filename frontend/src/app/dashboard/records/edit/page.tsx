"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { RecordEditor } from "@/components/dashboard/record-editor/record-editor";
import { sanitizeRecordsReturnTo } from "@/lib/record-list-state";
import styles from "@/components/dashboard/record-editor/record-editor.module.css";

function EditRecordContent() {
  const searchParams = useSearchParams();
  const recordId = searchParams.get("recordId") ?? undefined;
  const returnTo = sanitizeRecordsReturnTo(searchParams.get("returnTo")) ?? undefined;

  return <RecordEditor mode="edit" recordId={recordId} returnTo={returnTo} recentlyCreated={searchParams.get("created") === "1"} />;
}

export default function EditRecordPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.loadingState} role="status" aria-live="polite">
          <div className={styles.loadingDot} aria-hidden="true" />
          <div className={styles.loadingDot} aria-hidden="true" />
          <div className={styles.loadingDot} aria-hidden="true" />
          <span>Loading record editor…</span>
        </div>
      }
    >
      <EditRecordContent />
    </Suspense>
  );
}
