"use client";

import Link from "@/components/safe-link";
import { useEffect, useState, type FormEvent } from "react";
import { listManagedCategories } from "@/lib/category-management-api";
import {
  archiveRecordForm,
  listManagedRecordForms,
  saveRecordForm,
  type ManagedRecordForm,
  type RecordFormField,
  type RecordFormOption,
} from "@/lib/category-record-forms-api";
import { DashboardApiError, getTemplateVersion, type FieldDataType } from "@/lib/dashboard-api";
import { getFieldOptionLabel } from "../record-editor/record-editor-utils";
import styles from "./category-management.module.css";
import { ConfirmationDialog } from "../confirmation-dialog";
import { useUnsavedChanges } from "../use-unsaved-changes";

const answerTypes: Record<FieldDataType, { label: string; example: string }> = {
  text: { label: "Short answer", example: "Site code 007" },
  long_text: { label: "Longer answer", example: "Field observations" },
  integer: { label: "Whole number", example: "Number of springs, such as 3" },
  decimal: { label: "Number with decimals", example: "Water temperature, such as 18.5" },
  boolean: { label: "Yes or no", example: "Was water flowing?" },
  date: { label: "Date", example: "Survey date" },
  choice: { label: "Choose one", example: "Water clarity" },
  multi_choice: { label: "Choose several", example: "Materials observed" },
};

type DraftOption = RecordFormOption & { localId: string };
type DraftField = Omit<RecordFormField, "options"> & { localId: string; options: DraftOption[] };
type Draft = { current?: ManagedRecordForm; name: string; fields: DraftField[] };

function changesError(error: unknown) {
  if (error instanceof DashboardApiError && error.status === 409) {
    return "This record type or its saved records changed. Review the refreshed list before trying again.";
  }
  return error instanceof Error ? error.message : "The change could not be saved. Try again.";
}

function asChoice(type: FieldDataType) {
  return type === "choice" || type === "multi_choice";
}

function optionPreview(field: DraftField) {
  const options = field.options.filter((option) => option.label.trim());
  switch (field.dataType) {
    case "long_text":
      return <textarea rows={2} />;
    case "integer":
      return <input type="number" step="1" />;
    case "decimal":
      return <input type="number" step="any" />;
    case "date":
      return <input type="date" />;
    case "boolean":
      return (
        <select defaultValue="">
          <option value="">Choose an answer</option>
          <option>Yes</option>
          <option>No</option>
        </select>
      );
    case "choice":
      return (
        <select defaultValue="">
          <option value="">Choose an answer</option>
          {options.map((option) => (
            <option key={option.localId}>{option.label}</option>
          ))}
        </select>
      );
    case "multi_choice":
      return (
        <span className={styles.formChoiceGroup}>
          {options.map((option) => (
            <label key={option.localId}>
              <input type="checkbox" />
              {option.label}
            </label>
          ))}
        </span>
      );
    default:
      return <input type="text" />;
  }
}

export function CategoryRecordForms({ categoryId }: { categoryId: string }) {
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [items, setItems] = useState<ManagedRecordForm[]>([]);
  const [loadKey, setLoadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedDraft, setSavedDraft] = useState("");
  const leaving = useUnsavedChanges(draft !== null && JSON.stringify(draft) !== savedDraft);

  useEffect(() => {
    let active = true;
    void Promise.all([listManagedCategories(), listManagedRecordForms(categoryId)])
      .then(([categories, forms]) => {
        if (!active) return;
        const category = categories.find(
          (item) => item.id === categoryId && item.status === "active",
        );
        setCategoryName(category?.name ?? null);
        setItems(forms);
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(changesError(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryId, loadKey]);

  function reload() {
    setLoading(true);
    setLoadError("");
    setLoadKey((current) => current + 1);
  }

  async function startEdit(current: ManagedRecordForm) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const template = await getTemplateVersion(current.versionId);
      const fields = template.fields
        .filter((field) => field.status === "active")
        .map((field) => ({
          localId: field.id,
          label: field.label,
          key: field.stableKey,
          dataType: field.dataType,
          required: field.required,
          options:
            Array.isArray(field.validation.options) && asChoice(field.dataType)
              ? field.validation.options
                  .filter((key): key is string => typeof key === "string")
                  .map((key) => ({
                    localId: key,
                    key,
                    label: getFieldOptionLabel(field, key),
                  }))
              : [],
        }));
      const nextDraft = { current, name: current.name, fields };
      setSavedDraft(JSON.stringify(nextDraft));
      setDraft(nextDraft);
    } catch (cause) {
      setError(changesError(cause));
    } finally {
      setBusy(false);
    }
  }

  function changeFields(update: (fields: DraftField[]) => DraftField[]) {
    setDraft((current) => (current ? { ...current, fields: update(current.fields) } : null));
  }

  function changeField(localId: string, change: Partial<DraftField>) {
    changeFields((fields) =>
      fields.map((field) => (field.localId === localId ? { ...field, ...change } : field)),
    );
  }

  function moveField(index: number, offset: number) {
    changeFields((fields) => {
      const next = [...fields];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    setError("");
    setMessage("");
    const name = draft.name.trim();
    const fields = draft.fields.map(({ key, label, dataType, required, options }) => ({
      key,
      label: label.trim(),
      dataType,
      required,
      options: options.map((option) => ({ key: option.key, label: option.label.trim() })),
    }));
    if (!name || fields.some((field) => !field.label)) {
      setError("Enter a name for the record type and a label for every field.");
      return;
    }
    if (
      fields.some(
        (field) =>
          asChoice(field.dataType) &&
          (!field.options.length ||
            field.options.some((option) => !option.label) ||
            new Set(field.options.map((option) => option.label)).size !== field.options.length),
      )
    ) {
      setError(
        "Give every choice field at least one choice and use a different label for each choice.",
      );
      return;
    }
    setBusy(true);
    try {
      await saveRecordForm(categoryId, { name, fields }, draft.current);
      setDraft(null);
      setMessage("Record type saved. The form is ready for new records in this category.");
      reload();
    } catch (cause) {
      if (cause instanceof DashboardApiError && cause.status === 409) {
        setError(
          "This form changed while you were editing. Open the latest form before saving. Your edits are still shown here.",
        );
        reload();
      } else {
        setError(changesError(cause));
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(current: ManagedRecordForm) {
    const count = current.recordCount;
    if (
      !window.confirm(
        `Remove “${current.name}” from ${categoryName}? ${count} saved ${count === 1 ? "record will" : "records will"} remain available.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await archiveRecordForm(categoryId, current);
      setMessage("Record type removed from new entries. Saved records are preserved.");
      reload();
    } catch (cause) {
      setError(changesError(cause));
      reload();
    } finally {
      setBusy(false);
    }
  }

  const availableCount = items.filter((item) => !item.archived).length;
  return (
    <div className={styles.workspace}>
      <Link data-ui-action="back"
        className={styles.backLink}
        href={`/dashboard/categories#category-${encodeURIComponent(categoryId)}`}
      >
        ← Back to categories
      </Link>
      <header className={styles.workspaceHeader}>
        <h1>{categoryName ? `Record types in ${categoryName}` : "Record types"}</h1>
        {categoryName && (
          <p>
            A record type describes what you document, such as a spring survey. Its fields are what
            you fill in for each record.
          </p>
        )}
      </header>
      {loading && <p role="status">Loading record types…</p>}
      {loadError && (
        <div className={styles.error} role="alert">
          {loadError}{" "}
          <button data-ui-action="secondary" type="button" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {!loading && !loadError && !categoryName && (
        <p role="alert">This category is unavailable for records.</p>
      )}
      {!loading && !loadError && categoryName && (
        <section className={styles.panel} aria-label="Record types">
          {items.length === 0 && (
            <p>Add the first record type to allow entries directly in this category.</p>
          )}
          {items.length > 0 && (
            <ul className={styles.recordFormList}>
              {items.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <p>
                      {item.archived
                        ? "Removed from new entries"
                        : `${item.recordCount} saved ${item.recordCount === 1 ? "record" : "records"}`}
                    </p>
                  </div>
                  {!item.archived && (
                    <div className={styles.formButtons}>
                      <button data-ui-action="secondary"
                        type="button"
                        disabled={busy || Boolean(draft)}
                        onClick={() => leaving.requestDiscard(() => void startEdit(item))}
                        aria-label={`Edit ${item.name}`}
                      >
                        Edit
                      </button>
                      {!item.protectedDefault && availableCount > 1 && (
                        <button data-ui-action="destructive"
                          type="button"
                          disabled={busy || Boolean(draft)}
                          onClick={() => void remove(item)}
                          aria-label={`Remove ${item.name}`}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!draft && (
            <div className={styles.formButtons}>
              <button data-ui-action="primary"
                type="button"
                disabled={busy}
                onClick={() => leaving.requestDiscard(() => {
                  setError("");
                  setMessage("");
                  const nextDraft = { name: "", fields: [] };
                  setSavedDraft(JSON.stringify(nextDraft));
                  setDraft(nextDraft);
                })}
              >
                Add record type
              </button>
            </div>
          )}
        </section>
      )}
      {draft && categoryName && (
        <div className={styles.formBuilder}>
          <section className={styles.panel} aria-labelledby="record-form-heading">
            <h2 id="record-form-heading">
              {draft.current ? `Edit ${draft.current.name}` : "Add record type"}
            </h2>
            <p>
              Changes apply to new records in {categoryName}. Saved records keep their previous
              form.
            </p>
            <p>Use the record’s Location, Sources, and Media sections for those details.</p>
            <form className={styles.form} onSubmit={(event) => void submit(event)}>
              <label>
                Record type name
                <input
                  autoComplete="off"
                  required
                  maxLength={160}
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </label>
              {draft.fields.map((field, index) => (
                <fieldset key={field.localId} className={styles.formField} disabled={busy}>
                  <legend>{field.label || "New field"}</legend>
                  <label>
                    Field label
                    <input
                      required
                      maxLength={160}
                      value={field.label}
                      onChange={(event) =>
                        changeField(field.localId, { label: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    What should someone enter?
                    <select
                      value={field.dataType}
                      onChange={(event) => {
                        const dataType = event.target.value as FieldDataType;
                        changeField(field.localId, {
                          dataType,
                          options: asChoice(dataType) ? field.options : [],
                        });
                      }}
                    >
                      {Object.entries(answerTypes).map(([type, answer]) => (
                        <option key={type} value={type}>
                          {answer.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <small>Example · {answerTypes[field.dataType].example}</small>
                  <label className={styles.formCheck}>
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) =>
                        changeField(field.localId, { required: event.target.checked })
                      }
                    />{" "}
                    Required
                  </label>
                  {asChoice(field.dataType) && (
                    <div className={styles.formOptions}>
                      {field.options.map((option) => (
                        <div key={option.localId} className={styles.formOption}>
                          <label>
                            Choice
                            <input
                              required
                              maxLength={160}
                              value={option.label}
                              onChange={(event) =>
                                changeField(field.localId, {
                                  options: field.options.map((candidate) =>
                                    candidate.localId === option.localId
                                      ? { ...candidate, label: event.target.value }
                                      : candidate,
                                  ),
                                })
                              }
                            />
                          </label>
                          <button data-ui-action="destructive"
                            type="button"
                            aria-label={`Remove choice ${option.label || "without a label"}`}
                            onClick={() =>
                              changeField(field.localId, {
                                options: field.options.filter(
                                  (candidate) => candidate.localId !== option.localId,
                                ),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button data-ui-action="secondary"
                        type="button"
                        disabled={field.options.length >= 50}
                        onClick={() =>
                          changeField(field.localId, {
                            options: [
                              ...field.options,
                              { localId: crypto.randomUUID(), label: "" },
                            ],
                          })
                        }
                      >
                        Add choice
                      </button>
                    </div>
                  )}
                  <div className={styles.formButtons}>
                    <button data-ui-action="utility"
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveField(index, -1)}
                    >
                      Move up
                    </button>
                    <button data-ui-action="utility"
                      type="button"
                      disabled={index === draft.fields.length - 1}
                      onClick={() => moveField(index, 1)}
                    >
                      Move down
                    </button>
                    <button data-ui-action="destructive"
                      type="button"
                      onClick={() =>
                        changeFields((fields) =>
                          fields.filter((candidate) => candidate.localId !== field.localId),
                        )
                      }
                    >
                      Remove field
                    </button>
                  </div>
                </fieldset>
              ))}
              <div className={styles.formButtons}>
                <button data-ui-action="secondary"
                  type="button"
                  disabled={busy || draft.fields.length >= 100}
                  onClick={() =>
                    changeFields((fields) => [
                      ...fields,
                      {
                        localId: crypto.randomUUID(),
                        label: "",
                        dataType: "text",
                        required: false,
                        options: [],
                      },
                    ])
                  }
                >
                  Add field
                </button>
                <button data-ui-action="primary" type="submit" disabled={busy}>
                  {busy ? "Saving…" : "Save record type"}
                </button>
                <button data-ui-action="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => leaving.requestDiscard(() => {
                    setDraft(null);
                    setError("");
                  })}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
          <section className={`${styles.panel} ${styles.formPreview}`} aria-label="Form preview">
            <h2>Form preview</h2>
            <p>{draft.name || "Untitled record type"}</p>
            {draft.fields.length === 0 && <p>Add fields to see them here.</p>}
            <div className={styles.form}>
              {draft.fields.map((field) =>
                field.dataType === "multi_choice" ? (
                  <fieldset className={styles.formField} key={field.localId}>
                    <legend>
                      {field.label || "New field"}
                      {field.required && " (required)"}
                    </legend>
                    {optionPreview(field)}
                  </fieldset>
                ) : (
                  <label key={field.localId}>
                    {field.label || "New field"}
                    {field.required && " (required)"}
                    {optionPreview(field)}
                  </label>
                ),
              )}
            </div>
          </section>
        </div>
      )}
      {leaving.pendingExit && <ConfirmationDialog
        title="Discard unsaved form changes?"
        message="Changes to this record type form since the last save will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        onCancel={leaving.keepEditing}
        onConfirm={leaving.discardChanges}
      />}
    </div>
  );
}
