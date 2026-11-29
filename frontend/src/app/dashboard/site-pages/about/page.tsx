"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlignLeft, ArrowLeft, ArrowUpRight, Check, ChevronDown, Compass, Eye, EyeOff, FileText, List, Mail, Plus, Save, Send, Trash2, Users } from "lucide-react";
import Link from "@/components/safe-link";
import { useAuth } from "@/components/auth-provider";
import { AboutArticle } from "@/app/about/about-article";
import { starterAbout, type AboutContent } from "@/lib/about-content";
import { DashboardApiError, requestAboutEditor, type AboutEditorState } from "@/lib/dashboard-api";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ConfirmationDialog } from "@/components/dashboard/confirmation-dialog";
import { EditorFeedback } from "@/components/dashboard/editor-feedback";
import { useUnsavedChanges } from "@/components/dashboard/use-unsaved-changes";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "./page.module.css";

type FormRow<T> = { key: string; value: T };
type AboutForm = Omit<AboutContent, "activities" | "profiles"> & {
  activities: FormRow<AboutContent["activities"][number]>[];
  profiles: FormRow<AboutContent["profiles"][number]>[];
};
type AboutAction = "save" | "publish" | "unpublish";
type FieldIssue = { id: string; message: string };

function validateFields(form: AboutForm): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  if (!form.title.trim()) issues.push({ id: "about-title", message: "Enter a page title." });
  form.activities.forEach(({ key, value }, index) => {
    if (!value.title.trim()) issues.push({ id: `about-${key}-title`, message: `Enter a title for activity ${index + 1}.` });
  });
  form.profiles.forEach(({ key, value }, index) => {
    if (!value.name.trim()) issues.push({ id: `about-${key}-name`, message: `Enter a display name for profile ${index + 1}.` });
    if (value.email && !emailPattern.test(value.email)) issues.push({ id: `about-${key}-email`, message: `Enter a valid email for profile ${index + 1}.` });
    if (value.link) {
      let valid = false;
      try {
        const url = new URL(value.link);
        valid = url.protocol === "https:" && !url.username && !url.password && Boolean(url.hostname);
      } catch {
        // The field message below explains the expected URL.
      }
      if (!valid) issues.push({ id: `about-${key}-link`, message: `Enter an HTTPS link for profile ${index + 1}.` });
    }
  });
  if (form.contactEmail && !emailPattern.test(form.contactEmail)) issues.push({ id: "about-contact-email", message: "Enter a valid website email address." });
  return issues;
}

function createForm(content: AboutContent): AboutForm {
  return {
    ...content,
    activities: content.activities.map((value, index) => ({ value, key: `activity-${index}` })),
    profiles: content.profiles.map((value, index) => ({ value, key: `profile-${index}` })),
  };
}

function serializeForm(form: AboutForm): AboutContent {
  return { ...form, activities: form.activities.map(({ value }) => value), profiles: form.profiles.map(({ value }) => value) };
}

function TextField({ id, error, label, value, change, multiline = false, type = "text", max = 300, required = false }: {
  id?: string;
  error?: string;
  label: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
  type?: "text" | "email" | "url";
  max?: number;
  required?: boolean;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const control = { id: fieldId, name: id ?? label, value, maxLength: max, required, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${fieldId}-error` : undefined };
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}{required ? " (required)" : ""}</label>
      {multiline ? <textarea {...control} rows={4} onChange={(event) => change(event.target.value)} /> : (
        <input {...control} type={type} onChange={(event) => change(event.target.value)} />
      )}
      {error && <span id={`${fieldId}-error`} className={styles.fieldError}>{error}</span>}
    </div>
  );
}

export default function AboutEditorPage() {
  const { user, loading } = useAuth();
  const canEdit = user?.role === "admin" || user?.role === "teacher";
  return (
    <div className={styles.editor} data-dashboard-editor>
      <Link href={user?.role === "admin" ? "/dashboard/site-pages" : "/dashboard"} className={styles.back}><ArrowLeft size={18} aria-hidden="true" /> {user?.role === "admin" ? "Site pages" : "Dashboard"}</Link>
      <DashboardPageHeader title="Edit About page" icon={FileText} description="Write and preview the page before publishing it for visitors." />
      {loading ? <p role="status">Checking access…</p> : canEdit ? <AboutEditor /> : (
        <p role="alert">{user ? "Only teachers and admins can edit the About page." : <Link href="/account">Sign in to edit the About page</Link>}</p>
      )}
    </div>
  );
}

function AboutEditor() {
  const [page, setPage] = useState<AboutEditorState | null>(null);
  const [form, setForm] = useState<AboutForm>(() => createForm(starterAbout));
  const [reload, setReload] = useState(0);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [pending, setPending] = useState<AboutAction | null>(null);
  const [confirmation, setConfirmation] = useState<"publish" | "unpublish" | null>(null);
  const [invalidAttempt, setInvalidAttempt] = useState(0);
  const [error, setError] = useState<DashboardApiError | null>(null);
  const [notice, setNotice] = useState("");
  const [failedAction, setFailedAction] = useState<AboutAction | null>(null);
  const nextRow = useRef(0);
  const summary = useRef<HTMLDivElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const previewToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    requestAboutEditor(undefined, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setPage(result);
      setForm(createForm(result.content ?? starterAbout));
    }).catch((cause: DashboardApiError) => {
      if (!controller.signal.aborted) setError(cause);
    });
    return () => controller.abort();
  }, [reload]);

  const content = serializeForm(form);
  const changed = JSON.stringify(content) !== JSON.stringify(page?.content ?? starterAbout);
  const leaving = useUnsavedChanges(changed);
  const issues = invalidAttempt > 0 ? validateFields(form) : [];
  const field = (id: string) => ({ id, error: issues.find((item) => item.id === id)?.message });

  useEffect(() => {
    if (invalidAttempt && view === "edit") summary.current?.focus();
  }, [invalidAttempt, view]);

  useEffect(() => {
    if (view === "preview") previewHeading.current?.focus();
  }, [view]);

  function focusField(id: string) {
    const input = document.getElementById(id);
    const disclosure = input?.closest("details");
    if (disclosure) disclosure.open = true;
    input?.focus();
  }

  function update(field: keyof Omit<AboutForm, "activities" | "profiles">, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function changeActivity(key: string, change: Partial<AboutContent["activities"][number]>) {
    setForm((previous) => ({ ...previous, activities: previous.activities.map((row) => row.key === key ? { key, value: { ...row.value, ...change } } : row) }));
  }

  function changeProfile(key: string, change: Partial<AboutContent["profiles"][number]>) {
    setForm((previous) => ({ ...previous, profiles: previous.profiles.map((row) => row.key === key ? { key, value: { ...row.value, ...change } } : row) }));
  }

  async function submit(action: AboutAction) {
    if (!page || page.archived || pending) return;
    setError(null);
    setNotice("");
    setFailedAction(null);
    if (action === "publish" && (!page.canPublish || changed)) return;
    if (action === "unpublish" && !page.publishedAt) return;
    if (action === "save" && validateFields(form).length > 0) {
      setView("edit");
      setInvalidAttempt((attempt) => attempt + 1);
      return;
    }
    setPending(action);
    try {
      const result = await requestAboutEditor(action === "save" ? { content, expectedRevision: page.revision } : { action, expectedRevision: page.revision });
      setPage(result);
      setInvalidAttempt(0);
      if (result.content && action !== "unpublish") setForm(createForm(result.content));
      setNotice({ save: "Draft saved. You can publish it whenever you’re ready.", publish: "About page published.", unpublish: "About page taken offline. Its content is saved." }[action]);
    } catch (cause) {
      setFailedAction(action);
      if (cause instanceof DashboardApiError) {
        if (cause.status === 409) {
          setError(new DashboardApiError("The page changed while you were editing. Your changes are still here. Reload the latest version when you are ready to discard them.", 409, "conflict"));
        } else if (cause.status === 400) {
          setError(new DashboardApiError("Check the text length, public email addresses, and HTTPS profile links. Your changes are still in this form.", 400, "validation"));
        } else {
          setError(cause);
        }
      } else {
        setError(new DashboardApiError("The request failed. Your changes are still in this form.", 0, "network"));
      }
    } finally {
      setPending(null);
    }
  }

  function loadLatest() {
    setError(null);
    setNotice("");
    setInvalidAttempt(0);
    setPage(null);
    setReload((value) => value + 1);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit("save");
  }

  const problem = error && <EditorFeedback tone={failedAction === "publish" && page?.hasDraft && error.kind !== "conflict" ? "warning" : "error"}>
    {failedAction === "publish" && page?.hasDraft && error.kind !== "conflict" && <strong>Draft still saved.</strong>}
    <p>{error.message}</p>
    {error.kind === "unauthorized" && <Link href="/account" target="_blank" rel="noopener">Sign in in a new tab</Link>}
    {error.kind !== "unauthorized" && !page && <button type="button" className={controls.button} onClick={loadLatest}>Try again</button>}
    {error.kind === "conflict" && <button type="button" className={controls.button} onClick={() => leaving.requestDiscard(loadLatest)}>Discard changes and reload</button>}
  </EditorFeedback>;

  if (!page) return problem || <p role="status">Loading About page…</p>;
  if (page.archived) return <p role="status">The About page is archived and unavailable for editing.</p>;
  const saveDisabled = Boolean(pending || (page.content && !changed));
  const publishDisabled = Boolean(pending || changed || !page.canPublish);
  const draftStatus = changed ? "Unsaved changes" : page.hasDraft ? "Draft saved" : "No draft";

  return (
    <>
      <div className={styles.statusBar}>
        <div className={styles.state} aria-live="polite">
          <div className={styles.statusRow}>
            <span className={page.publishedAt ? styles.live : styles.status}>{page.publishedAt && <Check size={14} aria-hidden="true" />}{page.publishedAt ? "Live" : "Offline"}</span>
            <span className={changed ? styles.unsaved : styles.status}>{draftStatus}</span>
          </div>
        </div>
        {page.publishedAt && <Link href="/about" target="_blank" rel="noopener" className={controls.quiet}>View live page <ArrowUpRight aria-hidden="true" /></Link>}
      </div>

      {view === "preview" && (
        <section aria-labelledby="about-preview-heading" className={styles.preview}>
          <div className={styles.statusBar}>
            <h2 ref={previewHeading} id="about-preview-heading" tabIndex={-1}>{changed ? "Preview of unsaved changes" : page.hasDraft ? "Draft preview" : "Page preview"}</h2>
            <button type="button" className={controls.button} onClick={() => {
              setView("edit");
              requestAnimationFrame(() => previewToggle.current?.focus());
            }}>Back to editing</button>
          </div>
          <AboutArticle content={content} preview />
        </section>
      )}
      <form id="about-form" className={styles.form} onSubmit={save} noValidate hidden={view !== "edit"}>
        {issues.length > 0 && <div ref={summary} className={styles.problem} tabIndex={-1} aria-labelledby="about-error-heading">
          <h2 id="about-error-heading">Check these fields</h2>
          <ul>{issues.map(({ id, message }) => <li key={id}><a href={`#${id}`} onClick={(event) => { event.preventDefault(); focusField(id); }}>{message}</a></li>)}</ul>
        </div>}
          <fieldset disabled={Boolean(pending)} className={styles.sections}>
            <details name="about-section" open>
              <summary><AlignLeft aria-hidden="true" /> Page introduction <ChevronDown aria-hidden="true" /></summary>
              <div className={styles.fields}>
                <TextField {...field("about-title")} label="Page title" value={form.title} change={(value) => update("title", value)} required />
                <TextField label="Tagline" value={form.tagline} change={(value) => update("tagline", value)} />
                <TextField label="Introduction" value={form.introduction} change={(value) => update("introduction", value)} multiline max={10000} />
              </div>
            </details>
            <details name="about-section">
              <summary><List aria-hidden="true" /> Activities ({form.activities.length}) <ChevronDown aria-hidden="true" /></summary>
              <div className={styles.fields}>
                <TextField label="Section heading" value={form.activitiesTitle} change={(value) => update("activitiesTitle", value)} />
                <TextField label="Section introduction" value={form.activitiesIntro} change={(value) => update("activitiesIntro", value)} multiline max={3000} />
                {form.activities.map(({ key, value }) => (
                  <fieldset key={key} className={styles.entry}>
                    <legend>{value.title || "New activity"}</legend>
                    <TextField {...field(`about-${key}-title`)} label="Activity title" value={value.title} required change={(title) => changeActivity(key, { title })} />
                    <TextField label="Description" value={value.description} multiline max={10000} change={(description) => changeActivity(key, { description })} />
                    <button type="button" className={controls.danger} aria-label={`Remove ${value.title || "new activity"}`} onClick={() => setForm((previous) => ({ ...previous, activities: previous.activities.filter((row) => row.key !== key) }))}><Trash2 aria-hidden="true" /> Remove activity</button>
                  </fieldset>
                ))}
                <button type="button" className={controls.button} onClick={() => {
                  const key = `new-${nextRow.current++}`;
                  setForm((previous) => ({ ...previous, activities: [...previous.activities, { key, value: { title: "", description: "" } }] }));
                }}><Plus size={18} aria-hidden="true" /> Add activity</button>
              </div>
            </details>
            <details name="about-section">
              <summary><Compass aria-hidden="true" /> Vision and closing line <ChevronDown aria-hidden="true" /></summary>
              <div className={styles.fields}>
                <TextField label="Vision heading" value={form.visionTitle} change={(value) => update("visionTitle", value)} />
                <TextField label="Vision" value={form.vision} change={(value) => update("vision", value)} multiline max={10000} />
                <TextField label="Closing line" value={form.closing} change={(value) => update("closing", value)} />
              </div>
            </details>
            <details name="about-section">
              <summary><Users aria-hidden="true" /> Public profiles ({form.profiles.length}) <ChevronDown aria-hidden="true" /></summary>
              <div className={styles.fields}>
                <p>List teachers or other contributors here. Email addresses and links are visible to anyone after publication.</p>
                <TextField label="Section heading" value={form.profilesTitle} change={(value) => update("profilesTitle", value)} />
                {form.profiles.map(({ key, value }) => (
                  <fieldset key={key} className={styles.entry}>
                    <legend>{value.name || "New profile"}</legend>
                    <TextField {...field(`about-${key}-name`)} label="Display name" value={value.name} required change={(name) => changeProfile(key, { name })} />
                    <TextField label="Short description" value={value.description} multiline max={10000} change={(description) => changeProfile(key, { description })} />
                    <div className={styles.columns}>
                      <TextField {...field(`about-${key}-email`)} label="Public email" type="email" value={value.email} max={254} change={(email) => changeProfile(key, { email })} />
                      <TextField {...field(`about-${key}-link`)} label="Profile or website link (HTTPS)" type="url" value={value.link} max={2048} change={(link) => changeProfile(key, { link })} />
                    </div>
                    <button type="button" className={controls.danger} aria-label={`Remove ${value.name || "new profile"}`} onClick={() => setForm((previous) => ({ ...previous, profiles: previous.profiles.filter((row) => row.key !== key) }))}><Trash2 aria-hidden="true" /> Remove profile</button>
                  </fieldset>
                ))}
                <button type="button" className={controls.button} onClick={() => {
                  const key = `new-${nextRow.current++}`;
                  setForm((previous) => ({ ...previous, profiles: [...previous.profiles, { key, value: { name: "", description: "", email: "", link: "" } }] }));
                }}><Plus size={18} aria-hidden="true" /> Add profile</button>
              </div>
            </details>
            <details name="about-section">
              <summary><Mail aria-hidden="true" /> Website contact <ChevronDown aria-hidden="true" /></summary>
              <div className={styles.fields}>
                <TextField label="Contact heading" value={form.contactTitle} change={(value) => update("contactTitle", value)} />
                <TextField {...field("about-contact-email")} label="Website email" type="email" max={254} value={form.contactEmail} change={(value) => update("contactEmail", value)} />
                <p>Leave the email blank to hide the public contact section.</p>
              </div>
            </details>
          </fieldset>
      </form>
      <div className={controls.footer}>
        <div className={controls.actions}>
          <button type="submit" form="about-form" className={publishDisabled || !saveDisabled ? controls.primary : controls.button} disabled={saveDisabled}>
            <Save aria-hidden="true" />{pending === "save" ? "Saving…" : "Save draft"}
          </button>
          <button ref={previewToggle} type="button" className={controls.button} disabled={Boolean(pending)} onClick={() => setView(view === "edit" ? "preview" : "edit")}>
            {view === "edit" ? <><Eye aria-hidden="true" /> Preview changes</> : <><FileText aria-hidden="true" /> Back to editing</>}
          </button>
          {page.canPublish && <button type="button" className={publishDisabled ? controls.button : controls.primary} disabled={publishDisabled} onClick={() => setConfirmation("publish")}>
            <Send aria-hidden="true" />{pending === "publish" ? "Publishing…" : "Publish draft"}
          </button>}
          {page.publishedAt && <button type="button" className={controls.danger} disabled={Boolean(pending)} onClick={() => setConfirmation("unpublish")}>
            <EyeOff aria-hidden="true" />{pending === "unpublish" ? "Taking offline…" : "Take offline"}
          </button>}
        </div>
        {page.hasDraft && !page.canPublish && <p className={styles.help}>This draft is unavailable for publication.</p>}
        {changed && page.canPublish && <p className={styles.help}>Save your changes before publishing.</p>}
        {problem}
        {notice && <EditorFeedback tone="success">{notice}</EditorFeedback>}
      </div>
      {confirmation && <ConfirmationDialog
        title={confirmation === "publish" ? "Publish the About page?" : "Take the About page offline?"}
        message={confirmation === "publish" ? "Visitors will see this saved draft as the new About page." : "Visitors will no longer see this page. Its content stays saved for editing and republishing."}
        confirmLabel={confirmation === "publish" ? "Publish About page" : "Take offline"}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          setConfirmation(null);
          void submit(confirmation);
        }}
      />}
      {leaving.pendingExit && <ConfirmationDialog
        title="Discard unsaved About changes?"
        message="Edits made since the last save will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        onCancel={leaving.keepEditing}
        onConfirm={leaving.discardChanges}
      />}
    </>
  );

}
