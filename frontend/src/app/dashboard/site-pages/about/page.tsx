"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, FileText, Plus, Trash2 } from "lucide-react";
import Link from "@/components/safe-link";
import { useAuth } from "@/components/auth-provider";
import { AboutArticle } from "@/app/about/about-article";
import { starterAbout, type AboutContent } from "@/lib/about-content";
import { DashboardApiError, requestAboutEditor, type AboutEditorState } from "@/lib/dashboard-api";
import buttons from "@/components/dashboard/dashboard-list.module.css";
import styles from "./page.module.css";

type FormRow<T> = { key: string; value: T };
type AboutForm = Omit<AboutContent, "activities" | "profiles"> & {
  activities: FormRow<AboutContent["activities"][number]>[];
  profiles: FormRow<AboutContent["profiles"][number]>[];
};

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

function TextField({ label, value, change, multiline = false, type = "text", max = 300, required = false }: {
  label: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
  type?: "text" | "email" | "url";
  max?: number;
  required?: boolean;
}) {
  return (
    <label className={styles.field}>
      <span>{label}{required ? " (required)" : ""}</span>
      {multiline ? <textarea rows={4} value={value} maxLength={max} onChange={(event) => change(event.target.value)} /> : (
        <input type={type} value={value} maxLength={max} required={required} onChange={(event) => change(event.target.value)} />
      )}
    </label>
  );
}

const primary = `${buttons.button} ${buttons.buttonPrimary}`;

export default function AboutEditorPage() {
  const { user, loading } = useAuth();
  const canEdit = user?.role === "admin" || user?.role === "teacher";
  return (
    <div className={styles.editor}>
      <header className={styles.header}>
        <Link href={user?.role === "admin" ? "/dashboard/site-pages" : "/dashboard"} className={styles.back}><ArrowLeft size={18} aria-hidden="true" /> {user?.role === "admin" ? "Site pages" : "Dashboard"}</Link>
        <h1>Edit About page</h1>
      </header>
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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<DashboardApiError | null>(null);
  const [notice, setNotice] = useState("");
  const nextRow = useRef(0);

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

  useEffect(() => {
    if (!changed) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [changed]);

  function update(field: keyof Omit<AboutForm, "activities" | "profiles">, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function changeActivity(key: string, change: Partial<AboutContent["activities"][number]>) {
    setForm((previous) => ({ ...previous, activities: previous.activities.map((row) => row.key === key ? { key, value: { ...row.value, ...change } } : row) }));
  }

  function changeProfile(key: string, change: Partial<AboutContent["profiles"][number]>) {
    setForm((previous) => ({ ...previous, profiles: previous.profiles.map((row) => row.key === key ? { key, value: { ...row.value, ...change } } : row) }));
  }

  async function submit(action: "save" | "publish" | "unpublish") {
    if (!page || page.archived || pending) return;
    setError(null);
    setNotice("");
    if (action === "publish" && (!page.canPublish || changed)) return;
    if (action === "unpublish" && (!page.publishedAt || !window.confirm("Take the About page offline? Its content will remain available to edit and republish."))) return;
    if (action === "save" && (!content.title.trim() || content.activities.some((item) => !item.title.trim()) ||
        content.profiles.some((item) => !item.name.trim()))) {
      setError(new DashboardApiError("Enter a page title, a title for each activity, and a name for each profile.", 400, "validation"));
      return;
    }
    setPending(true);
    try {
      const result = await requestAboutEditor(action === "save" ? { content, expectedRevision: page.revision } : { action, expectedRevision: page.revision });
      setPage(result);
      if (result.content && action !== "unpublish") setForm(createForm(result.content));
      setNotice({ save: "Draft saved. You can publish it whenever you’re ready.", publish: "About page published.", unpublish: "About page taken offline. Its content is saved." }[action]);
    } catch (cause) {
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
      setPending(false);
    }
  }

  function loadLatest() {
    setError(null);
    setNotice("");
    setPage(null);
    setReload((value) => value + 1);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit("save");
  }

  const problem = error && <div className={styles.problem} role="alert">
    <p>{error.message}</p>
    {error.kind === "unauthorized" && <Link href="/account" target="_blank" rel="noopener">Sign in in a new tab</Link>}
    {error.kind !== "unauthorized" && !page && <button type="button" className={buttons.button} onClick={loadLatest}>Try again</button>}
    {error.kind === "conflict" && <button type="button" className={buttons.button} onClick={loadLatest}>Discard changes and reload</button>}
  </div>;

  if (!page) return problem || <p role="status">Loading About page…</p>;
  if (page.archived) return <p role="status">The About page is archived and unavailable for editing.</p>;

  return (
    <>
      <div className={styles.toolbar}>
        <div>
          <p className={styles.status}>{changed ? "Unsaved changes" : page.hasDraft ? "Draft" : page.publishedAt ? "Published" : "Unpublished"}</p>
          <p>{page.hasDraft && page.publishedAt ? "The previous version is still live." : !page.content ? "Start with the supplied copy or make it your own." : null}</p>
        </div>
        <div className={styles.actions}>
          {page.publishedAt && <Link href="/about" target="_blank" rel="noopener" className={buttons.button}>View live page</Link>}
          <button type="button" className={buttons.button} disabled={pending} onClick={() => setView(view === "edit" ? "preview" : "edit")}>
            {view === "edit" ? <><Eye size={18} aria-hidden="true" /> Preview</> : <><FileText size={18} aria-hidden="true" /> Back to editing</>}
          </button>
          {view === "edit" && <button type="submit" form="about-form" className={primary} disabled={pending || Boolean(page.content && !changed)}>{pending ? "Saving…" : "Save draft"}</button>}
          {page.canPublish && !changed && <button type="button" className={primary} disabled={pending} onClick={() => void submit("publish")}>Publish draft</button>}
          {page.publishedAt && <button type="button" className={buttons.button} disabled={pending} onClick={() => void submit("unpublish")}>Take offline</button>}
        </div>
      </div>
      {problem}
      <p className={styles.notice} role="status">{notice}</p>

      {view === "preview" ? (
        <section aria-label="About page preview" className={styles.preview}>
          <p>{changed ? "Preview of your unsaved changes" : page.hasDraft ? "Draft preview" : "Page preview"}</p>
          <AboutArticle content={content} preview />
        </section>
      ) : (
        <form id="about-form" className={styles.form} onSubmit={save} noValidate>
          <fieldset disabled={pending} className={styles.sections}>
            <details open>
              <summary>Page introduction</summary>
              <div className={styles.fields}>
                <TextField label="Page title" value={form.title} change={(value) => update("title", value)} required />
                <TextField label="Tagline" value={form.tagline} change={(value) => update("tagline", value)} />
                <TextField label="Introduction" value={form.introduction} change={(value) => update("introduction", value)} multiline max={10000} />
              </div>
            </details>
            <details>
              <summary>Activities ({form.activities.length})</summary>
              <div className={styles.fields}>
                <TextField label="Section heading" value={form.activitiesTitle} change={(value) => update("activitiesTitle", value)} />
                <TextField label="Section introduction" value={form.activitiesIntro} change={(value) => update("activitiesIntro", value)} multiline max={3000} />
                {form.activities.map(({ key, value }) => (
                  <fieldset key={key} className={styles.entry}>
                    <legend>{value.title || "New activity"}</legend>
                    <TextField label="Activity title" value={value.title} required change={(title) => changeActivity(key, { title })} />
                    <TextField label="Description" value={value.description} multiline max={10000} change={(description) => changeActivity(key, { description })} />
                    <button type="button" className={styles.remove} aria-label={`Remove ${value.title || "new activity"}`} onClick={() => setForm((previous) => ({ ...previous, activities: previous.activities.filter((row) => row.key !== key) }))}><Trash2 size={17} aria-hidden="true" /> Remove activity</button>
                  </fieldset>
                ))}
                <button type="button" className={buttons.button} onClick={() => {
                  const key = `new-${nextRow.current++}`;
                  setForm((previous) => ({ ...previous, activities: [...previous.activities, { key, value: { title: "", description: "" } }] }));
                }}><Plus size={18} aria-hidden="true" /> Add activity</button>
              </div>
            </details>
            <details>
              <summary>Vision and closing line</summary>
              <div className={styles.fields}>
                <TextField label="Vision heading" value={form.visionTitle} change={(value) => update("visionTitle", value)} />
                <TextField label="Vision" value={form.vision} change={(value) => update("vision", value)} multiline max={10000} />
                <TextField label="Closing line" value={form.closing} change={(value) => update("closing", value)} />
              </div>
            </details>
            <details>
              <summary>Public profiles ({form.profiles.length})</summary>
              <div className={styles.fields}>
                <p>List teachers or other contributors here. Email addresses and links are visible to anyone after publication.</p>
                <TextField label="Section heading" value={form.profilesTitle} change={(value) => update("profilesTitle", value)} />
                {form.profiles.map(({ key, value }) => (
                  <fieldset key={key} className={styles.entry}>
                    <legend>{value.name || "New profile"}</legend>
                    <TextField label="Display name" value={value.name} required change={(name) => changeProfile(key, { name })} />
                    <TextField label="Short description" value={value.description} multiline max={10000} change={(description) => changeProfile(key, { description })} />
                    <div className={styles.columns}>
                      <TextField label="Public email" type="email" value={value.email} max={254} change={(email) => changeProfile(key, { email })} />
                      <TextField label="Profile or website link (HTTPS)" type="url" value={value.link} max={2048} change={(link) => changeProfile(key, { link })} />
                    </div>
                    <button type="button" className={styles.remove} aria-label={`Remove ${value.name || "new profile"}`} onClick={() => setForm((previous) => ({ ...previous, profiles: previous.profiles.filter((row) => row.key !== key) }))}><Trash2 size={17} aria-hidden="true" /> Remove profile</button>
                  </fieldset>
                ))}
                <button type="button" className={buttons.button} onClick={() => {
                  const key = `new-${nextRow.current++}`;
                  setForm((previous) => ({ ...previous, profiles: [...previous.profiles, { key, value: { name: "", description: "", email: "", link: "" } }] }));
                }}><Plus size={18} aria-hidden="true" /> Add profile</button>
              </div>
            </details>
            <details>
              <summary>Website contact</summary>
              <div className={styles.fields}>
                <TextField label="Contact heading" value={form.contactTitle} change={(value) => update("contactTitle", value)} />
                <TextField label="Website email" type="email" max={254} value={form.contactEmail} change={(value) => update("contactEmail", value)} />
                <p>Leave the email blank to hide the public contact section.</p>
              </div>
            </details>
          </fieldset>
        </form>
      )}
    </>
  );

}
