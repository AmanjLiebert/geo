import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./editor-controls.module.css";

const icons = { success: CheckCircle2, error: CircleAlert, info: Info, warning: TriangleAlert };

export function EditorFeedback({ tone = "info", children }: {
  tone?: keyof typeof icons;
  children: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div className={styles.feedback} data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
