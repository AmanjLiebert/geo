"use client";

import Link from "@/components/safe-link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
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
import { EditorFeedback } from "../editor-feedback";
import controls from "../editor-controls.module.css";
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
  const [feedback, setFeedback] = useState<{ tone: "success" | "warning" | "error"; text: string } | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [publicationRequested, setPublicationRequested] = useState(false);
  const existingImageId = savedImageId;
  const formRef = useRef<HTMLFormElement>(null);
  const publishIntent = useRef(false);
  const snapshot = JSON.stringify({ title, summary, description, position, parentId });
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const leaving = useUnsavedChanges(snapshot !== savedSnapshot || Boolean(image || rights || removeImage));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || createdId) return;
    const publishAfterSave = mode === "edit" && publishIntent.current;
    setBusy(true);
    setFeedback(null);
    try {
      if ([title, summary, description].some((value) => value.trim().length < 2)) {
        setFeedback({ tone: "error", text: "Enter at least two characters in the title, summary, and description." });
        return;
      }
      if (image && !rights.trim()) {
        setFeedback({ tone: "error", text: "Add the image credit and rights before saving." });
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
        setSavedImageId(uploadedId ?? null);
        setCreatedId(id);
        setFeedback({ tone: "success", text: parentId ? "Subcategory draft created." : "Category draft created." });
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
        setFeedback({ tone: "success", text: "Category published. Visitors can see these changes." });
      } else if (result.state === "draft_saved") {
        setFeedback({ tone: "success", text: "Draft saved." });
      } else if (
        result.cause instanceof DashboardApiError &&
        result.cause.kind === "forbidden"
      ) {
        setFeedback({ tone: "warning", text: "Draft saved. You do not have access to publish these changes." });
      } else if (
        result.cause instanceof DashboardApiError &&
        result.cause.kind === "validation"
      ) {
        setFeedback({ tone: "warning", text: "Draft saved. Complete the publication requirements and try again." });
      } else {
        setFeedback({ tone: "warning", text: "Draft saved. Publication failed. Try publishing again." });
      }
      router.refresh();
    } catch (cause) {
      setFeedback({ tone: "error", text: cause instanceof DashboardApiError
        ? cause.status === 404 && parentId
          ? "The parent category is no longer available. Return to Categories to choose another."
          : cause.message
        : "Changes could not be saved. Try again." });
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
    <div className={styles.workspace} data-dashboard-editor>
      <Link href="/dashboard/categories" className={controls.quiet}>
        <ArrowLeft aria-hidden="true" /> Categories
      </Link>
      <header className={styles.workspaceHeader}>
        <h1>{mode === "create" ? (parent ? "Add subcategory" : "Add category") : `Edit ${category?.name ?? "category"}`}</h1>
        <p>
          {mode === "create"
            ? (parent ? `Add a subcategory under ${parent.name}.` : "Create a top-level subject or place a subcategory under an existing subject.")
            : "Save a private draft, or explicitly publish when the category is ready for visitors."}
        </p>
      </header>
      <section className={styles.categoryPanel}>
        <form ref={formRef} className={styles.form} onSubmit={(event) => void submit(event)}>
          <fieldset className={styles.categoryFields} disabled={busy || Boolean(createdId)}>
            {mode === "create" && (
              <label>
                Place under
                <select name="parentId" value={parentId} disabled={Boolean(parent)} onChange={(event) => setParentId(event.target.value)}>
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
              <input name="title" required minLength={2} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label>
              Summary
              <input name="summary" required minLength={2} maxLength={500} value={summary} onChange={(event) => setSummary(event.target.value)} />
            </label>
            <label>
              Description
              <textarea name="description" required minLength={2} maxLength={4000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            {mode === "edit" && (
                <label className={styles.displayOrder}>
                  Display order
                  <input name="position" required type="number" min={0} max={100000} step={1} value={position} onChange={(event) => setPosition(Number(event.target.value))} />
                </label>
            )}
            <details className={styles.categoryImageSection} inert={busy || Boolean(createdId)}>
              <summary>Category image {existingImageId ? "(added)" : "(optional for draft)"}</summary>
              <CategoryImageInput
                existingMediaAssetId={existingImageId}
                file={image}
                onFileChange={setImage}
                rights={rights}
                onRightsChange={setRights}
                removeExisting={removeImage}
                onRemoveExistingChange={setRemoveImage}
              />
            </details>
          </fieldset>
          <div className={controls.footer}>
            <div className={controls.actions}>
              {createdId ? <>
                <Link href={`/dashboard/categories/edit?categoryId=${encodeURIComponent(createdId)}`} className={controls.primary}>Continue editing</Link>
                <Link href={`/dashboard/categories#category-${encodeURIComponent(parentId || createdId)}`} className={controls.button}>Back to categories</Link>
              </> : <>
              <button type="submit" className={controls.primary} disabled={busy}>
                <Save aria-hidden="true" /> {busy ? "Saving…" : "Save draft"}
              </button>
              {mode === "edit" && (
                <button
                  type="button"
                  className={controls.button}
                  disabled={busy}
                  onClick={() => {
                    if (formRef.current?.reportValidity()) setPublicationRequested(true);
                  }}
                >
                  Save and publish
                </button>
              )}
              <Link href="/dashboard/categories" className={controls.button}>Cancel</Link>
              </>}
          </div>
          {feedback && <EditorFeedback tone={feedback.tone}>{feedback.text}</EditorFeedback>}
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
