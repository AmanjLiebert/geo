"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "@/components/safe-link";
import {
  listCategoryRecordTypes,
  DashboardApiError,
  type CategoryRecordType,
  type StructureCategory,
} from "@/lib/dashboard-api";
import { buildCategoryTree, getRecordCategoryPath } from "./record-editor-utils";
import type { StructureSelection } from "./record-editor-types";
import styles from "./record-editor.module.css";

type RecordStructureSelectorProps = {
  categories: StructureCategory[];
  initialSelection: StructureSelection;
  initialCategoryId?: string;
  isOpening: boolean;
  openingError: { categoryId: string; recordTypeId: string; message: string } | null;
  onConfirm: (selection: StructureSelection, recordTypes: CategoryRecordType[]) => void;
};

export function RecordStructureSelector({
  categories,
  initialSelection,
  initialCategoryId,
  isOpening,
  openingError,
  onConfirm,
}: RecordStructureSelectorProps) {
  const paths = useMemo(() => categories.filter((category) => category.recordsAllowed)
    .map((category) => getRecordCategoryPath(categories, category.id))
    .filter((path) => path.length > 0), [categories]);
  const roots = useMemo(() => buildCategoryTree(categories)
    .filter(({ category }) => paths.some((path) => path[0].id === category.id)),
  [categories, paths]);
  const initialId = initialSelection.categoryId ?? initialCategoryId;
  const initialPath = getRecordCategoryPath(categories, initialId);
  const initialRoot = roots.find(({ category }) => category.id === initialPath[0]?.id);
  const [rootId, setRootId] = useState(initialRoot?.category.id ?? "");
  const [categoryId, setCategoryId] = useState(
    initialId && paths.some((path) => path.at(-1)?.id === initialId) ? initialId : "",
  );
  const root = roots.find(({ category }) => category.id === rootId);
  const subcategories = paths.filter((path) => path[0].id === rootId && path.length > 1);

  return (
    <section className={`${styles.stepCard} ${styles.recordSetup}`} aria-labelledby="record-setup-heading">
      <header className={styles.stepHeader}>
        <p className={styles.stepNumber}>Part 1 of 2</p>
        <h2 id="record-setup-heading" className={styles.stepTitle} tabIndex={-1}>Category and record type</h2>
        <p className={styles.stepDescription}>
          The category tells people where to find the record. The record type, such as a specimen or a field observation, determines which fields you fill in.
        </p>
      </header>

      {roots.length === 0 ? (
        <div className={styles.bannerError} role="status">
          <div className={styles.bannerContent}>
            <strong>No categories can accept records yet.</strong>
            <p>Set up a category that allows records, then return to this form.</p>
            <Link className={styles.buttonSecondary} href="/dashboard/categories">Manage categories</Link>
          </div>
        </div>
      ) : (
        <div className={styles.recordSetupFields}>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="record-category">Category</label>
            <select
              id="record-category" name="category" className={styles.select} value={rootId} disabled={isOpening}
              onChange={(event) => {
                const next = roots.find(({ category }) => category.id === event.target.value);
                setRootId(event.target.value);
                setCategoryId(next?.allowsDirectRecords ? next.category.id : "");
              }}
            >
              <option value="">Choose a category</option>
              {roots.map(({ category }) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>

          {root && (subcategories.length > 0 || !categoryId) && (
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="record-subcategory">
                Subcategory {root.allowsDirectRecords ? "(optional)" : "(required)"}
              </label>
              <select id="record-subcategory" name="subcategory" className={styles.select} value={categoryId}
                disabled={isOpening} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="" disabled>{root.allowsDirectRecords ? "Choose where the record belongs" : "Choose a subcategory"}</option>
                {root.allowsDirectRecords && <option value={rootId}>Use {root.category.name}</option>}
                {subcategories.map((path) => {
                  const id = path[path.length - 1].id;
                  return <option key={id} value={id}>{path.slice(1).map(({ name }) => name).join(" / ")}</option>;
                })}
              </select>
            </div>
          )}

          {categoryId ? (
            <RecordTypePicker
              key={categoryId}
              categoryId={categoryId}
              initialRecordTypeId={initialSelection.categoryId === categoryId ? initialSelection.recordTypeId : null}
              isOpening={isOpening}
              openingError={openingError?.categoryId === categoryId ? openingError : null}
              onOpen={(recordTypeId, types) => onConfirm({
                parentCategoryId: rootId,
                categoryId,
                isDirectAttachment: categoryId === rootId,
                recordTypeId,
              }, types)}
            />
          ) : (
            <p className={styles.fieldHelp}>
              {root ? "Choose a subcategory to see its record types." : "Choose a category to get started."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function RecordTypePicker({ categoryId, initialRecordTypeId, isOpening, openingError, onOpen }: {
  categoryId: string;
  initialRecordTypeId: string | null;
  isOpening: boolean;
  openingError: { recordTypeId: string; message: string } | null;
  onOpen: (recordTypeId: string, recordTypes: CategoryRecordType[]) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [types, setTypes] = useState<CategoryRecordType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordTypeId);
  const recordType = types?.find(({ id }) => id === selectedId) ?? (types?.length === 1 ? types[0] : undefined);
  const isLoading = types === null && loadError === null;
  const canOpen = Boolean(recordType) && !isOpening;

  useEffect(() => {
    const controller = new AbortController();
    listCategoryRecordTypes(categoryId, "en", controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) setTypes(items);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof DashboardApiError ? error.message : "Try loading the record types again.");
      });
    return () => controller.abort();
  }, [categoryId, attempt]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (types && recordType && canOpen) onOpen(recordType.id, types);
  }

  return (
    <form className={styles.recordTypePicker} onSubmit={submit}>
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel} htmlFor="record-type">Record type</label>
        <select
          id="record-type" name="recordType" className={styles.select} value={recordType?.id ?? ""}
          onChange={(event) => setSelectedId(event.target.value)} disabled={!types?.length || isOpening}
          aria-describedby={recordType?.description ? "record-type-help" : undefined}
        >
          <option value="" disabled>{isLoading ? "Loading record types…" : "Choose a record type"}</option>
          {types?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        {recordType?.description && <p id="record-type-help" className={styles.fieldHelp}>{recordType.description}</p>}
      </div>

      {isLoading && <p className={styles.fieldHelp} role="status">Loading record types…</p>}
      {loadError && (
        <div className={styles.bannerError} role="alert">
          <div className={styles.bannerContent}>
            <strong>Could not load record types</strong>
            <p>{loadError}</p>
            <button type="button" className={styles.buttonSecondary} onClick={() => {
              setLoadError(null);
              setAttempt((value) => value + 1);
            }}><RotateCcw size={16} aria-hidden="true" /> Retry</button>
          </div>
        </div>
      )}
      {types?.length === 0 && (
        <div className={styles.bannerError} role="status">
          <div className={styles.bannerContent}>
            <p>This category has no record types. Choose a different category or set up a type for this one.</p>
            <Link className={styles.buttonSecondary} href={`/dashboard/categories/record-types?categoryId=${encodeURIComponent(categoryId)}`}>
              Manage record types
            </Link>
          </div>
        </div>
      )}

      {Boolean(types?.length) && (
        <div className={styles.recordSetupActions}>
          <button type="submit" className={styles.buttonPrimary} disabled={!canOpen}>
            {isOpening ? "Opening scientific fields…" : "Open scientific fields"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          {openingError && recordType?.id === openingError.recordTypeId && (
            <p className={styles.fieldError} role="alert">{openingError.message} Choose Open scientific fields to retry.</p>
          )}
        </div>
      )}
    </form>
  );
}
