"use client";

import { Archive, BookOpen, ClipboardList, ListChecks, Plus, type LucideIcon } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import { researchLibraryPath } from "@/lib/research-library-api";
import styles from "./research-dashboard.module.css";

type ResearchSection = "library" | "review" | "submissions" | "archives" | "upload";

export function ResearchHeader({ section, title }: { section: ResearchSection; title?: string }) {
  const { user } = useAuth();
  const tabs: { section: ResearchSection; label: string; href: string; icon: LucideIcon }[] = [
    { section: "library", label: "Library", href: researchLibraryPath, icon: BookOpen },
    { section: "submissions", label: "My Submissions", href: `${researchLibraryPath}/submissions`, icon: ClipboardList },
    ...(user?.role === "admin" ? [{ section: "review" as const, label: "Review Queue", href: `${researchLibraryPath}/review`, icon: ListChecks }] : []),
    { section: "archives", label: "Archive", href: `${researchLibraryPath}?status=archived`, icon: Archive },
  ];
  const titles = { library: "Research Library", review: "Review Queue", submissions: "My Submissions", archives: "Archived Research", upload: "New Research" };
  return <>
    <DashboardPageHeader icon={BookOpen} title={title ?? titles[section]}
      action={(section === "library" || section === "submissions") && <Link className={controls.primary} href={`${researchLibraryPath}/new`}>
        <Plus aria-hidden="true" /> New Research
      </Link>} />
    <nav className={styles.tabs} aria-label="Research workspace">
      {tabs.map(({ icon: Icon, ...tab }) => <Link key={tab.section} href={tab.href} aria-current={section === tab.section ? "page" : undefined}><Icon aria-hidden="true" />{tab.label}</Link>)}
    </nav>
  </>;
}
