"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, RotateCcw } from "lucide-react";
import Link from "@/components/safe-link";
import { getDashboardCategoryImageId } from "@/lib/category-management-api";
import { EditorFeedback } from "../editor-feedback";
import { RecordCategoryVisual } from "../record-list/record-category-visual";
import controls from "../editor-controls.module.css";
import {
  listCategoryRecordTypes,
  DashboardApiError,
  type CategoryRecordType,
  type StructureCategory,
} from "@/lib/dashboard-api";
import { buildCategoryTree, getRecordCategoryPath } from "./record-editor-utils";
import type { StructureSelection } from "./record-editor-types";
import styles from "./record-editor.module.css";

const steps = ["Category", "Record type", "Scientific fields"] as const;
type SetupStage = "category" | "subcategory" | "type";
type OpeningError = { categoryId: string; recordTypeId: string; message: string };

export function RecordCreationProgress({ current }: { current: 0 | 1 | 2 }) {
  return (
    <ol className={styles.creationProgress} aria-label="Record creation progress">
      {steps.map((label, index) => (
        <li key={label} aria-current={index === current ? "step" : undefined}>
          <span className={styles.progressMark} aria-hidden="true">
            {index < current ? <Check size={13} /> : index + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}

export function RecordStructureSelector({
  categories,
  initialSelection,
  initialCategoryId,
  isOpening,
  openingError,
  onConfirm,
}: {
  categories: StructureCategory[];
  initialSelection: StructureSelection;
  initialCategoryId?: string;
  isOpening: boolean;
  openingError: OpeningError | null;
  onConfirm: (selection: StructureSelection, recordTypes: CategoryRecordType[]) => void;
}) {
  const paths = useMemo(() => categories.filter((category) => category.recordsAllowed)
    .map((category) => getRecordCategoryPath(categories, category.id))
    .filter((path) => path.length > 0), [categories]);
  const roots = useMemo(() => buildCategoryTree(categories)
    .filter(({ category }) => paths.some((path) => path[0].id === category.id)),
  [categories, paths]);
  const initialId = initialSelection.categoryId ?? initialCategoryId;
  const initialPath = getRecordCategoryPath(categories, initialId);
  const initialRoot = roots.find(({ category }) => category.id === initialPath[0]?.id);
  const initialEligible = paths.some((path) => path.at(-1)?.id === initialId);
  const [rootId, setRootId] = useState(initialRoot?.category.id ?? "");
  const [categoryId, setCategoryId] = useState(initialEligible ? initialId ?? "" : "");
  const [stage, setStage] = useState<SetupStage>(initialEligible ? "type" : initialRoot ? "subcategory" : "category");
  const [recordTypeId, setRecordTypeId] = useState(initialSelection.recordTypeId);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const root = roots.find(({ category }) => category.id === rootId);
  const subcategories = paths.filter((path) => path[0].id === rootId && path.length > 1);
  const currentPath = paths.find((path) => path.at(-1)?.id === categoryId);

  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [stage]);

  function moveTo(next: SetupStage) {
    moved.current = true;
    setStage(next);
  }

  function chooseCategory(id: string) {
    if (id !== categoryId) setRecordTypeId(null);
    setCategoryId(id);
    moveTo("type");
  }

  function chooseRoot(id: string) {
    if (id !== rootId) {
      setCategoryId("");
      setRecordTypeId(null);
    }
    setRootId(id);
    if (paths.some((path) => path[0].id === id && path.length > 1)) moveTo("subcategory");
    else chooseCategory(id);
  }

  function back() {
    moveTo(stage === "type" && subcategories.length > 0 ? "subcategory" : "category");
  }

  const title = stage === "category" ? "Choose a category" : stage === "subcategory" ? "Choose a subcategory" : "Choose a record type";
  const context = stage === "subcategory"
    ? root?.category.name
    : currentPath?.map(({ name }) => name).join(" / ");

  return (
    <section className={`${styles.stepCard} ${styles.recordSetup}`} aria-labelledby="record-setup-heading">
      <RecordCreationProgress current={stage === "type" ? 1 : 0} />
      <header className={styles.setupHeading}>
        <h2 id="record-setup-heading" className={styles.stepTitle} tabIndex={-1} ref={heading}>{title}</h2>
        {stage !== "category" && context && <p className={styles.setupContext}>{context}</p>}
        {stage === "type" && <p className={styles.fieldHelp}>The type determines which scientific fields you fill in.</p>}
      </header>

      {!roots.length && (
        <EditorFeedback tone="warning">
          <p>Set up a category that can accept records to continue.</p>
          <Link href="/dashboard/categories">Manage categories</Link>
        </EditorFeedback>
      )}

      {stage === "category" && roots.length > 0 && (
        <ul className={styles.setupChoices} aria-label="Categories">
          {roots.map(({ category }) => (
            <Choice key={category.id} category={category} selected={category.id === rootId} onChoose={() => chooseRoot(category.id)} />
          ))}
        </ul>
      )}

      {stage === "subcategory" && (
        <ul className={styles.setupChoices} aria-label="Subcategories">
          {root?.allowsDirectRecords && (
            <Choice category={root.category} label={`Use ${root.category.name} directly`}
              selected={rootId === categoryId} onChoose={() => chooseCategory(rootId)} />
          )}
          {subcategories.map((path) => {
            const category = path[path.length - 1];
            return <Choice key={category.id} category={category} label={path.slice(1).map(({ name }) => name).join(" / ")}
              selected={category.id === categoryId} onChoose={() => chooseCategory(category.id)} />;
          })}
        </ul>
      )}

      {stage === "type" ? (
        <RecordTypePicker
          key={categoryId}
          categoryId={categoryId}
          selectedId={recordTypeId}
          onSelect={setRecordTypeId}
          isOpening={isOpening}
          openingError={openingError?.categoryId === categoryId ? openingError : null}
          onBack={back}
          onOpen={(recordTypeId, types) => onConfirm({
            parentCategoryId: rootId,
            categoryId,
            isDirectAttachment: categoryId === rootId,
            recordTypeId,
          }, types)}
        />
      ) : stage === "subcategory" && (
        <div className={controls.footer}>
          <div className={controls.actions}>
            <button data-ui-action="back" type="button" className={styles.setupBack} onClick={back}><ArrowLeft aria-hidden="true" /> Back</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Choice({ category, label = category.name, selected, onChoose }: {
  category: StructureCategory;
  label?: string;
  selected: boolean;
  onChoose: () => void;
}) {
  return (
    <li>
      <button type="button" data-ui-action="selection"
        className={selected ? `${styles.setupChoice} active` : styles.setupChoice} onClick={onChoose}>
        <RecordCategoryVisual stableKey={category.stableKey} imageMediaAssetId={getDashboardCategoryImageId(category)} />
        <span>{label}{selected && <small>Selected</small>}</span>
        {selected ? <Check aria-hidden="true" size={17} /> : <ChevronRight aria-hidden="true" size={17} />}
      </button>
    </li>
  );
}

function RecordTypePicker({ categoryId, selectedId, onSelect, isOpening, openingError, onBack, onOpen }: {
  categoryId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  isOpening: boolean;
  openingError: OpeningError | null;
  onBack: () => void;
  onOpen: (recordTypeId: string, recordTypes: CategoryRecordType[]) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [types, setTypes] = useState<CategoryRecordType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const recordType = types?.find(({ id }) => id === selectedId) ?? (types?.length === 1 ? types[0] : undefined);

  useEffect(() => {
    const controller = new AbortController();
    listCategoryRecordTypes(categoryId, "en", controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) setTypes(items);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error instanceof DashboardApiError ? error.message : "Try loading the record types again.");
      });
    return () => controller.abort();
  }, [categoryId, attempt]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (types && recordType && !isOpening) onOpen(recordType.id, types);
  }

  return (
    <form className={styles.recordTypePicker} onSubmit={submit}>
      {types && types.length > 0 && (
        <fieldset disabled={isOpening} className={styles.typeChoices}>
          <legend className={styles.typeLegend}>Available record types</legend>
          <div className={styles.setupChoices}>
            {types.map(({ id, name, description }) => (
              <label key={id} className={styles.typeChoice}>
                <input type="radio" name="record-type" value={id} aria-label={name}
                  aria-describedby={description && id === recordType?.id ? `type-help-${id}` : undefined}
                  checked={id === recordType?.id} onChange={() => onSelect(id)} />
                <span>{name}{description && id === recordType?.id && <small id={`type-help-${id}`}>{description}</small>}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!types && !loadError && <EditorFeedback>Loading record types…</EditorFeedback>}
      {types?.length === 0 && (
        <EditorFeedback tone="warning">
          <p>This category has no record types.</p>
          <Link href={`/dashboard/categories/record-types?categoryId=${encodeURIComponent(categoryId)}`}>Manage record types</Link>
        </EditorFeedback>
      )}

      <div className={controls.footer}>
        <div className={controls.actions}>
          <button data-ui-action="back" type="button" className={styles.setupBack} onClick={onBack} disabled={isOpening}><ArrowLeft aria-hidden="true" /> Back</button>
          {loadError ? (
            <button type="button" className={controls.button} onClick={() => {
              setLoadError(null);
              setAttempt((value) => value + 1);
            }}><RotateCcw aria-hidden="true" /> Retry</button>
          ) : (
            <button data-ui-action="primary" type="submit" className={styles.setupNext} disabled={!recordType || isOpening}>
              {isOpening ? "Opening scientific fields…" : "Open scientific fields"} <ArrowRight aria-hidden="true" />
            </button>
          )}
        </div>
        {loadError && <EditorFeedback tone="error">{loadError}</EditorFeedback>}
        {openingError && recordType?.id === openingError.recordTypeId && (
          <EditorFeedback tone="error">{openingError.message} Try opening the fields again.</EditorFeedback>
        )}
      </div>
    </form>
  );
}
