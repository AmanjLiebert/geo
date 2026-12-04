"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { FileText, ImagePlus, MapPin } from "lucide-react";
import { MapSurface } from "@/components/visitor-map/map-surface";
import {
  getMapRecordOptions, listMapRecords, saveMapEntry, uploadMapMedia,
  type ManagedMapEntry, type MapList, type MapRecord, type MapRecordOptions, type PlacePoint,
} from "@/lib/visitor-map-api";
import { buildRecordEditHref } from "@/lib/record-list-state";
import { getOnlineMediaPages } from "@/lib/record-extras-api";
import Link from "@/components/safe-link";
import styles from "./page.module.css";

type Source = "record" | "upload";
const acceptable = "image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf";

function RecordPicker({ choose }: { choose: (record: MapRecord) => void }) {
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [request, setRequest] = useState(0);
  const [result, setResult] = useState<MapList<MapRecord> | null>(null);
  const [error, setError] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let current = true;
    void listMapRecords(offset, query).then(
      (items) => { if (current) setResult(items); },
      (reason: Error) => { if (current) setError(reason.message); },
    );
    return () => { current = false; };
  }, [offset, query, request]);

  function search() {
    setResult(null);
    setError("");
    setOffset(0);
    setQuery(searchInput.current?.value.trim() ?? "");
    setRequest((value) => value + 1);
  }

  return <div className={styles.picker}>
    <div className={styles.tools}>
      <label htmlFor="map-record-search">Find a Record
        <input ref={searchInput} id="map-record-search" type="search" name="recordSearch" maxLength={120} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); search(); }
        }} />
      </label>
      <button data-ui-action="primary" type="button" onClick={search}>Find Records</button>
    </div>
    {error ? <p className={styles.error} role="alert">{error}</p> : !result ? <p role="status">Loading records…</p> :
      result.items.length ? <ul className={styles.recordChoices}>{result.items.map((record) => (
        <li key={record.id}><button type="button" onClick={() => choose(record)}>
          <span dir="auto">{record.title}</span><span>{record.status === "published" ? "Published" : "Unpublished"}</span>
        </button></li>
      ))}</ul> : <p role="status">No records found.</p>}
    <div className={styles.actions}>
      {offset > 0 && <button data-ui-action="pagination" data-ui-direction="previous" type="button" onClick={() => { setResult(null); setOffset(offset - 10); }}>Previous</button>}
      {result?.hasMore && <button data-ui-action="pagination" data-ui-direction="next" type="button" onClick={() => { setResult(null); setOffset(offset + 10); }}>More Records</button>}
    </div>
  </div>;
}

function AttachedMediaPreview({ id, label, video }: { id: string; label: string; video: boolean }) {
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    setLoading(true);
    setError("");
    try {
      const pages = await getOnlineMediaPages(id);
      const url = pages.find((page) => page.kind === (video ? "playback" : "display"))?.url;
      if (!url) throw new Error("This file preview is unavailable.");
      setPreview(url);
    } catch {
      setError("This file preview is unavailable. Try again if it has finished processing.");
    } finally { setLoading(false); }
  }
  if (preview && video) return <video src={preview} controls playsInline preload="metadata" aria-label={label}
    onError={() => { setPreview(""); setError("The preview expired. Load it again."); }} />;
  // eslint-disable-next-line @next/next/no-img-element -- Short-lived authenticated preview.
  if (preview) return <img src={preview} width={360} height={225} alt={label}
    onError={() => { setPreview(""); setError("The preview expired. Load it again."); }} />;
  return <div>
    <button data-ui-action="secondary" type="button" disabled={loading} onClick={() => void load()}>{loading ? "Loading Preview…" : "Load File Preview"}</button>
    {error && <p role="status">{error}</p>}
  </div>;
}

export function MapEntryEditor({ entry, onSaved, onCancel }: {
  entry?: ManagedMapEntry;
  onSaved: (published: boolean) => void;
  onCancel: () => void;
}) {
  const [source, setSource] = useState<Source>(entry && !entry.recordId ? "upload" : "record");
  const [recordId, setRecordId] = useState(entry?.recordId ?? "");
  const [recordTitle, setRecordTitle] = useState(entry?.recordTitle ?? "");
  const [recordOptions, setRecordOptions] = useState<MapRecordOptions | null>(null);
  const [recordError, setRecordError] = useState("");
  const [locationId, setLocationId] = useState(entry?.locationId ?? "");
  const [attachmentId, setAttachmentId] = useState(entry?.recordId ? entry.mediaId ?? "" : "");
  const [uploadId, setUploadId] = useState(entry?.recordId ? "" : entry?.mediaId ?? "");
  const [latitude, setLatitude] = useState(entry?.latitude?.toString() ?? "");
  const [longitude, setLongitude] = useState(entry?.longitude?.toString() ?? "");
  const [approximate, setApproximate] = useState(entry?.approximate ?? false);
  const [placeName, setPlaceName] = useState(entry?.placeName ?? "");
  const [description, setDescription] = useState(entry?.description ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string>();
  const [rights, setRights] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uploadedNewFile, setUploadedNewFile] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const editorRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => { editorRef.current?.focus(); }, []);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);
  useEffect(() => {
    if (!recordId) return;
    let current = true;
    void getMapRecordOptions(recordId).then((options) => {
      if (!current) return;
      setRecordOptions(options);
      if (options.locations.length === 1) {
        setLocationId((currentId) => currentId || options.locations[0].id);
        setPlaceName((name) => name || options.locations[0].label);
      }
    }, (reason: Error) => { if (current) setRecordError(reason.message); });
    return () => { current = false; };
  }, [recordId]);

  const point = useMemo(() => {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (latitude.trim() && longitude.trim() && Number.isFinite(lat) && Number.isFinite(lon) &&
      Math.abs(lat) <= 85 && Math.abs(lon) <= 180) return { latitude: lat, longitude: lon };
    return undefined;
  }, [latitude, longitude]);
  const markers = useMemo(() => point ? [{ ...point, id: "draft", label: "Public pin" }] : [], [point]);
  const location = recordOptions?.locations.find((item) => item.id === locationId);
  const attachment = recordOptions?.attachments.find((item) => item.id === attachmentId);
  const recordPreview = attachment ?? (!attachmentId ? recordOptions?.attachments.find((item) => item.primary) : undefined);
  const previewDescription = description || (source === "record" ? recordPreview?.description || recordOptions?.record.summary : "");
  const replacing = Boolean(file && !uploadedNewFile);
  const hasSource = source === "record" ? Boolean(recordOptions) : Boolean(file || uploadId);
  const ready = source === "record"
    ? Boolean(recordId && location && (!attachmentId || attachment))
    : Boolean((file || uploadId) && point);
  const publishable = source === "record"
    ? recordOptions?.record.status === "published" && (!attachmentId || attachment?.status === "approved")
    : Boolean(uploadId && !replacing && !uploadedNewFile && entry?.mediaStatus === "approved");

  function changeRecord(record?: MapRecord) {
    setRecordId(record?.id ?? "");
    setRecordTitle(record?.title ?? "");
    setRecordOptions(null);
    setRecordError("");
    setLocationId("");
    setAttachmentId("");
    setPlaceName("");
    setDirty(true);
  }

  function choosePoint(value: PlacePoint) {
    setLatitude(value.latitude.toFixed(6));
    setLongitude(value.longitude.toFixed(6));
    setDirty(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const published = submitter?.value === "publish";
    setError("");
    if (!placeName.trim() || (source === "upload" && !description.trim())) {
      setError("Enter a place name and describe the geological context for a field upload.");
      return;
    }
    if (source === "upload" && replacing && !rights) {
      setError("Confirm that you have permission to publish this file.");
      return;
    }
    setBusy(true);
    try {
      let mediaId = source === "record" ? attachmentId || undefined : uploadId;
      if (source === "upload" && replacing && file) {
        mediaId = await uploadMapMedia(file, "The contributor confirms they own this field media or have permission to publish it.");
        setUploadId(mediaId);
        setUploadedNewFile(true);
      }
      await saveMapEntry({
        placeName, description: description || undefined, published,
        ...(source === "record" ? { recordId, locationId, mediaId } : { ...point, approximate, mediaId }),
      }, entry?.id);
      onSaved(published);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The map entry could not be saved.");
    } finally { setBusy(false); }
  }

  return <section className={styles.editor} aria-labelledby="entry-title">
    <h2 id="entry-title" tabIndex={-1} ref={editorRef}>{entry ? "Edit Map Entry" : "Add to Map"}</h2>
    <form className={styles.editorGrid} onSubmit={submit} onChange={() => setDirty(true)}>
      <div className={styles.editorFields}>
        <fieldset disabled={busy}>
          <legend>1. Choose What to Show</legend>
          <div className={styles.sources}>
            <label><input type="radio" name="source" checked={source === "record"} onChange={() => setSource("record")} />
              <FileText size={18} aria-hidden="true" /> Record</label>
            <label><input type="radio" name="source" checked={source === "upload"} onChange={() => setSource("upload")} />
              <ImagePlus size={18} aria-hidden="true" /> Upload from Device</label>
          </div>
          {source === "record" ? (recordId ? <>
            <div className={styles.actions}><strong dir="auto">{recordTitle}</strong>
              <button data-ui-action="secondary" type="button" onClick={() => changeRecord()}>Change Record</button>
            </div>
            {recordError ? <p className={styles.error} role="alert">{recordError}</p> : recordOptions ? (
              <div className={styles.picker}>
                <label htmlFor="map-attachment">Show on Map</label>
                <select id="map-attachment" name="attachment" value={attachmentId} onChange={(event) => setAttachmentId(event.target.value)}>
                  <option value="">Whole Record</option>
                  {attachmentId && !attachment && <option value={attachmentId}>Previously selected file is unavailable</option>}
                  {recordOptions.attachments.map((item) => <option key={item.id} value={item.id}>
                    {item.kind === "image" ? "Photo" : "Video"} · {item.label}{item.status !== "approved" ? " (processing)" : ""}
                  </option>)}
                </select>
              </div>
            ) : <p role="status">Loading saved locations and media…</p>}
          </> : <RecordPicker choose={changeRecord} />) : <>
            <label htmlFor="map-file">Field Photo, Video, or PDF
              <input id="map-file" type="file" name="fieldFile" accept={acceptable} onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                setFilePreview(selected && (selected.type.startsWith("image/") || selected.type.startsWith("video/"))
                  ? URL.createObjectURL(selected) : undefined);
                setFile(selected);
                if (selected && selected !== file) {
                  setUploadedNewFile(false);
                  setRights(false);
                }
              }} />
            </label>
            <p>JPEG, PNG, WebP, MP4, WebM, or PDF.</p>
            {(file || entry?.filename) && <p dir="auto">{file?.name ?? entry?.filename}</p>}
            {replacing && <label className={styles.check}>
              <input type="checkbox" name="rights" checked={rights} onChange={(event) => setRights(event.target.checked)} />
              I own this file or have permission to publish it.
            </label>}
            {entry?.mediaStatus && !file && entry.mediaStatus !== "approved" && <p role="status">
              {["failed", "rejected", "archived"].includes(entry.mediaStatus)
                ? "This file is unavailable. Choose a replacement."
                : "This file is processing. The Map page will update its status automatically."}
            </p>}
          </>}
        </fieldset>
        {hasSource && <fieldset disabled={busy}>
          <legend>2. Place It on the Map</legend>
          {source === "record" ? (recordOptions?.locations.length ? (
            <div className={styles.picker}>
              <label htmlFor="map-location">Saved Public Location</label>
              <select id="map-location" name="recordLocation" required value={locationId}
                onChange={(event) => {
                  const next = recordOptions.locations.find((item) => item.id === event.target.value);
                  if (!placeName || placeName === location?.label) setPlaceName(next?.label ?? "");
                  setLocationId(event.target.value);
                }}>
                <option value="">Choose a Location</option>
                {locationId && !location && <option value={locationId}>Previously selected location is unavailable</option>}
                {recordOptions.locations.map((item) => <option key={item.id} value={item.id}>
                  {item.label}{item.approximate ? " (approximate)" : ""}
                </option>)}
              </select>
            </div>
          ) : recordOptions ? <p>Save a public or approximate location on this record first. <Link href={buildRecordEditHref(recordId)}>Open Record</Link></p>
            : null) : <>
            <p>Tap the map or enter a point that is safe to display publicly. For a sensitive site, place the pin in a nearby public area and mark it approximate.</p>
            <div className={styles.pickerMap}><MapSurface markers={markers} selectedId="draft" onPick={busy ? undefined : choosePoint} /></div>
            <div className={styles.coordinates}>
              <label htmlFor="map-latitude">Public Latitude
                <input id="map-latitude" type="number" name="latitude" inputMode="decimal" min="-85" max="85" step="any" required
                  value={latitude} onChange={(event) => setLatitude(event.target.value)} />
              </label>
              <label htmlFor="map-longitude">Public Longitude
                <input id="map-longitude" type="number" name="longitude" inputMode="decimal" min="-180" max="180" step="any" required
                  value={longitude} onChange={(event) => setLongitude(event.target.value)} />
              </label>
            </div>
            <label className={styles.check}><input type="checkbox" name="approximate" checked={approximate}
              onChange={(event) => setApproximate(event.target.checked)} /> This is an approximate location</label>
          </>}
          <label htmlFor="map-place">Place Name
            <input id="map-place" name="placeName" dir="auto" value={placeName} maxLength={240} required
              onChange={(event) => setPlaceName(event.target.value)} />
          </label>
          <label htmlFor="map-description">Geological Description {source === "record" ? "(optional)" : ""}
            <textarea id="map-description" name="description" dir="auto" value={description} maxLength={2000}
              required={source === "upload"} rows={3} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {(source === "record" ? location?.approximate : approximate) && <p>Keep exact coordinates and directions out of the place name and description.</p>}
        </fieldset>}
        {error && <p tabIndex={-1} ref={errorRef} className={styles.error} role="alert">{error}</p>}
        {ready && !publishable && <p>{source === "upload"
          ? "Save this as a draft while the file is processed. You can publish it here once it’s ready."
          : "Save a draft until the record is published and the selected file is ready."}</p>}
      </div>
      {hasSource && <aside className={styles.preview} aria-label="Visitor preview">
        <h3>How Visitors Will See It</h3>
        <div>
          <MapPin size={20} aria-hidden="true" />
          <strong dir="auto">{placeName || "Place name"}</strong>
          {(source === "record" ? location?.approximate : approximate) && <span>Approximate location</span>}
          {source === "upload" && filePreview && (
            file?.type.startsWith("video/") ? <video src={filePreview} controls playsInline aria-label={description || file.name} /> :
              /* eslint-disable-next-line @next/next/no-img-element -- In-memory upload preview. */
              <img src={filePreview} width={360} height={225} alt={description} />
          )}
          {source === "upload" && !file && uploadId && entry?.mediaStatus === "approved" &&
            (entry.mediaKind === "image" || entry.mediaKind === "video") && (
            <AttachedMediaPreview key={uploadId} id={uploadId} label={description || placeName} video={entry.mediaKind === "video"} />
          )}
          {source === "record" && recordTitle && <p dir="auto">{attachment ? `${attachment.label} · ${recordTitle}` : recordTitle}</p>}
          {source === "record" && recordPreview?.status === "approved" && (
            <AttachedMediaPreview key={recordPreview.id} id={recordPreview.id} label={recordPreview.label} video={recordPreview.kind === "video"} />
          )}
          {previewDescription && <p dir="auto">{previewDescription}</p>}
        </div>
      </aside>}
      <div className={styles.actions}>
        {publishable && <button type="submit" data-ui-action="primary" disabled={!ready || busy} value="publish">
          {busy ? "Saving…" : entry?.published ? "Update Visitor Map" : "Publish to Visitor Map"}
        </button>}
        {hasSource && (!entry?.published || !publishable) && <button type="submit" data-ui-action={publishable ? "secondary" : "primary"} disabled={!ready || busy} value="draft">
          {busy ? "Saving…" : entry?.published ? "Save Draft and Hide" : "Save Draft"}
        </button>}
        <button type="button" data-ui-action="secondary" disabled={busy} onClick={() => {
          if (!dirty || window.confirm("Discard unsaved map changes?")) onCancel();
        }}>Cancel</button>
      </div>
    </form>
  </section>;
}
