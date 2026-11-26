"use client";

import { ArrowUpRight, Layers, Plus } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import Link from "@/components/safe-link";
import { DashboardNavIcon } from "./dashboard-nav-icons";
import { getDashboardNavigation } from "./dashboard-nav-config";
import { DashboardPageHeader } from "./dashboard-page-header";
import actions from "./dashboard-list.module.css";
import styles from "./dashboard.module.css";

const taskLabels: Record<string, string> = {
  records: "Find records",
  categories: "Manage categories",
  research: "Browse research",
  "about-page": "Edit About page",
  "site-pages": "View site pages",
  news: "Browse news",
  users: "Manage users and invitations",
};

export function DashboardHome() {
  const { user } = useAuth();
  const { sections } = getDashboardNavigation(user?.role ?? "visitor");
  const greeting = user?.displayName ? `Welcome, ${user.displayName}` : "Dashboard";

  return <section className={styles.homeTasks} aria-labelledby="dashboard-home-heading">
    <DashboardPageHeader
      title={greeting}
      titleId="dashboard-home-heading"
      description="Work on the geological catalogue and website content."
      icon={Layers}
      action={<Link href="/dashboard/records/new" className={actions.buttonPrimary}>
        <Plus size={18} aria-hidden="true" /> Add record
      </Link>}
    />

    {sections.map((section) => <section key={section.id} className={styles.taskSection} aria-labelledby={`tasks-${section.id}`}>
      <h2 id={`tasks-${section.id}`}>{section.label}</h2>
      <ul className={styles.taskLinks}>
        {section.items.map((item) => item.href && <li key={item.id}>
          <Link href={item.href} className={styles.taskLink}>
            <DashboardNavIcon id={item.id} aria-hidden="true" />
            <strong>{taskLabels[item.id] ?? item.label}</strong>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </section>)}
  </section>;
}
