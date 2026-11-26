"use client";

import {
  BookOpen,
  FilePenLine,
  ClipboardCheck,
  ListPlus,
  type LucideIcon,
} from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import styles from "./record-editor.module.css";

export type RecordWorkspaceSectionId =
  | "record"
  | "evidence"
  | "optional"
  | "review";

export type RecordWorkspaceSection = {
  id: RecordWorkspaceSectionId;
  label: string;
  description: string;
};

const icons: Record<RecordWorkspaceSectionId, LucideIcon> = {
  record: FilePenLine,
  evidence: BookOpen,
  optional: ListPlus,
  review: ClipboardCheck,
};

export const defaultRecordWorkspaceSections: RecordWorkspaceSection[] = [
  {
    id: "record",
    label: "Record",
    description: "Details and scientific facts",
  },
  {
    id: "evidence",
    label: "Evidence",
    description: "Required source and main image",
  },
  {
    id: "optional",
    label: "Optional",
    description: "Location, connections, and extra files",
  },
  {
    id: "review",
    label: "Review and publish",
    description: "Readiness and approval",
  },
];

export function getRecordWorkspaceSections(
  status?: string,
): RecordWorkspaceSection[] {
  return status === "archived"
    ? defaultRecordWorkspaceSections.filter(
        (section) => section.id !== "review",
      )
    : defaultRecordWorkspaceSections;
}

export function RecordWorkspaceNav({
  sections,
  activeSection,
  onSelect,
  summaries = {},
}: {
  sections: RecordWorkspaceSection[];
  activeSection: RecordWorkspaceSectionId;
  onSelect: (section: RecordWorkspaceSectionId) => void;
  summaries?: Partial<Record<RecordWorkspaceSectionId, string>>;
}) {
  const [keyboardTab, setKeyboardTab] = useState<RecordWorkspaceSectionId | null>(null);
  const tabStop = keyboardTab && sections.some((section) => section.id === keyboardTab) ? keyboardTab : activeSection;

  function moveTabFocus(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const current = tabs.findIndex((tab) => tab === event.target);
    if (current < 0) return;
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = (current + 1) % tabs.length; break;
      case "ArrowUp": next = (current + tabs.length - 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setKeyboardTab(sections[next].id);
    tabs[next].focus();
  }

  return (
    <nav className={styles.workspaceNav} aria-label="Record sections">
      <p className={styles.workspaceNavLabel}>Record workspace</p>
      <div
        className={styles.workspaceNavList}
        role="tablist"
        aria-orientation="vertical"
        onKeyDown={moveTabFocus}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardTab(null);
        }}
      >
        {sections.map((section, index) => {
          const Icon = icons[section.id];
          const selected = activeSection === section.id;
          return (
            <button
              key={section.id}
              id={`record-tab-${section.id}`}
              type="button"
              role="tab"
              tabIndex={tabStop === section.id ? 0 : -1}
              aria-selected={selected}
              aria-controls={`record-panel-${section.id}`}
              className={
                selected
                  ? styles.workspaceNavButtonActive
                  : styles.workspaceNavButton
              }
              onClick={() => onSelect(section.id)}
            >
              <span className={styles.workspaceNavNumber}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <Icon className={styles.workspaceNavIcon} aria-hidden="true" />
              <span className={styles.workspaceNavCopy}>
                <strong>{section.label}</strong>
                <small>{summaries[section.id] ?? section.description}</small>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
