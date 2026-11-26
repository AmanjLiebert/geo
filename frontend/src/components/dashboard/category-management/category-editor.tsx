"use client";

import Link from "@/components/safe-link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import {
  createManagedCategory,
  getDashboardCategoryImageId,
  saveCategoryEdit,
  uploadCategoryImage,
  type ManagedCategory,
} from "@/lib/category-management-api";
import { DashboardApiError } from "@/lib/dashboard-api";
import { CategoryImageInput } from "./category-image-input";
import { ConfirmationDialog } from "../confirmation-dialog";
import { useUnsavedChanges } from "../use-unsaved-changes";
import styles from "./category-management.module.css";

export function CategoryEditor({
  mode,
  category,
  roots,
  parent,
}: {
  mode: "create" | "edit";
  category?: ManagedCategory;
  roots: ManagedCategory[];
  parent?: ManagedCategory;
}) {
  const router = useRouter();
  const pending = category?.draftRevision;
  const [parentId, setParentId] = useState(parent?.id ?? "");
  const [title, setTitle] = useState(pending?.title ?? category?.name ?? "");
  const [summary, setSummary] = useState(pending?.summary ?? category?.summary ?? "");
  const [description, setDescription] = useState(
    pending?.description ?? category?.description ?? "",
  );
  const [position, setPosition] = useState(pending?.position ?? category?.position ?? 0);
  const [image, setImage] = useState<File | null>(null);
  const [rights, setRights] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [savedImageId, setSavedImageId] = useState(
    category ? getDashboardCategoryImageId(category) : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [publicationRequested, setPublicationRequested] = useState(false);
  const existingImageId = savedImageId;
  const formRef = useRef<HTMLFormElement>(null);
  const publishIntent = useRef(false);
  const snapshot = JSON.stringify({ title, summary, description, position, parentId });
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const leaving = useUnsavedChanges(snapshot !== savedSnapshot || Boolean(image || rights || removeImage));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const publishAfterSave = mode === "edit" && publishIntent.current;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (image && !rights.trim()) {
        setError("Add the image credit and rights before saving.");
        return;
      }
      const uploadedId = image
        ? await uploadCategoryImage(image, rights.trim())
        : undefined;

      if (mode === "create") {
        const id = await createManagedCategory({
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim(),
          parentId: parentId || undefined,
          imageMediaAssetId: uploadedId,
        });
        setSavedSnapshot(snapshot);
        setImage(null);
        setRights("");
        router.push(`/dashboard/categories#category-${encodeURIComponent(parentId || id)}`);
        return;
      }

      if (!category) return;
      const nextImageId = uploadedId ?? (removeImage ? null : existingImageId);
      const result = await saveCategoryEdit(category.id, {
        title: title.trim(),
        summary: summary.trim(),
        description: description.trim(),
        imageMediaAssetId: nextImageId,
        position,
      }, publishAfterSave);
      setImage(null);
      setSavedSnapshot(snapshot);
      setSavedImageId(nextImageId);
      setRights("");
      setRemoveImage(false);
      if (result.state === "published") {
        setMessage("Changes saved and published. They are now live on the public website.");
      } else if (result.state === "draft_saved") {
        setMessage("Draft saved. These changes are not live on the public website.");
      } else if (
        result.cause instanceof DashboardApiError &&
        result.cause.kind === "forbidden"
      ) {
        setError("Your draft is safe, but you do not have access to publish these changes.");
      } else if (
        result.cause instanceof DashboardApiError &&
        result.cause.kind === "validation"
      ) {
        setError("Your draft is safe, but it is not live yet. Complete the publication requirements and try again.");
      } else {
        setError("Your draft is safe, but it could not be made live. Try publishing again.");
      }
      router.refresh();
    } catch {
      setError("Changes could not be saved. Check the details and try again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmPublication() {
    setPublicationRequested(false);
    publishIntent.current = true;
    try {
      formRef.current?.requestSubmit();
    } finally {
      publishIntent.current = false;
    }
  }

  return (
    <div className={styles.workspace}>
      <Link href="/dashboard/categories" className={styles.backLink}>
        ← Back to categories
      </Link>
      <header className={styles.workspaceHeader}>
        <h1>{mode === "create" ? (parent ? "Add subcategory" : "Add category") : `Edit ${category?.name ?? "category"}`}</h1>
        <p>
          {mode === "create"
            ? (parent ? `Add a subcategory under ${parent.name}.` : "Create a top-level subject or place a subcategory under an existing subject.")
            : "Save a private draft, or explicitly publish when the category is ready for visitors."}
        </p>
      </header>
      <section className={styles.panel}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {message && <p className={styles.success} role="status">{message}</p>}
        <form ref={formRef} className={styles.form} onSubmit={(event) => void submit(event)}>
          {mode === "create" && (
            <label>
              Place under
              <select value={parentId} disabled={Boolean(parent)} onChange={(event) => setParentId(event.target.value)}>
                <option value="">Top-level category</option>
                {roots
                  .filter((item) => item.status === "active")
                  .map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
              </select>
            </label>
          )}
          <label>
            Title
            <input required minLength={2} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label>
            Summary
            <input required minLength={2} maxLength={500} value={summary} onChange={(event) => setSummary(event.target.value)} />
          </label>
          <label>
            Description
            <textarea required minLength={2} maxLength={4000} rows={7} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {mode === "edit" && (
            <div className={styles.formGrid}>
              <div />
              <label>
                Display order
                <input required type="number" min={0} max={100000} step={1} value={position} onChange={(event) => setPosition(Number(event.target.value))} />
              </label>
            </div>
          )}
          <CategoryImageInput
            existingMediaAssetId={existingImageId}
            file={image}
            onFileChange={setImage}
            rights={rights}
            onRightsChange={setRights}
            removeExisting={removeImage}
            onRemoveExistingChange={setRemoveImage}
          />
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={busy}>
              {busy ? "Saving…" : "Save draft"}
            </button>
            {mode === "edit" && (
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={busy}
                onClick={() => {
                  if (formRef.current?.reportValidity()) setPublicationRequested(true);
                }}
              >
                Save and publish
              </button>
            )}
            <Link href="/dashboard/categories" className={styles.cancelButton}>Cancel</Link>
          </div>
        </form>
      </section>
      {publicationRequested && <ConfirmationDialog
        title={`Publish “${title.trim()}”?`}
        message="Your changes will be saved and made visible on the public website if publication succeeds."
        confirmLabel="Publish category"
        onCancel={() => setPublicationRequested(false)}
        onConfirm={confirmPublication}
      />}
      {leaving.pendingExit && <ConfirmationDialog
        title="Discard unsaved changes?"
        message="Changes to this category since the last save will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        onCancel={leaving.keepEditing}
        onConfirm={leaving.discardChanges}
      />}
    </div>
  );
}
