import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./dashboard-page-header.module.css";

export function DashboardPageHeader({ title, description, icon: Icon, action, titleId, compact = false }: {
  title: string;
  description?: string;
  icon: LucideIcon;
  action?: ReactNode;
  titleId?: string;
  compact?: boolean;
}) {
  return <header className={compact ? `${styles.header} ${styles.compact}` : styles.header}>
    <div className={styles.identity}>
      <span className={styles.icon}><Icon aria-hidden="true" /></span>
      <div>
        <h1 id={titleId}>{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </div>
    {action && <div className={styles.action}>{action}</div>}
  </header>;
}
