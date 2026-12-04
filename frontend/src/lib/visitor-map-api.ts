import { requestRecordResource, uploadScientificMedia } from "./record-extras-api";

export type PlacePoint = { latitude: number; longitude: number };
export type MapMediaKind = "image" | "video" | "document";
export const mapContentTypes = ["record", "image", "video", "document"] as const;
export type MapContentType = typeof mapContentTypes[number];
export type MapBrowseOptions = {
  content?: MapContentType;
  sort?: "recent" | "name";
  bounds?: string;
  entry?: string;
};
export type MapEntry = PlacePoint & {
  id: string;
  placeName: string;
  description: string | null;
  approximate: boolean;
  record: { publicId: string; categorySlug: string; slug: string | null; title: string } | null;
  media: { kind: MapMediaKind; alt: string | null; credit: string | null; licence: string | null; pageCount: number } | null;
};
export type MapList<T> = { items: T[]; hasMore: boolean; total?: number };
export type MapRecord = { id: string; title: string; status: string; summary?: string | null };
export type MapRecordOptions = {
  record: MapRecord;
  locations: (PlacePoint & { id: string; label: string; approximate: boolean })[];
  attachments: { id: string; label: string; kind: "image" | "video"; status: string; primary: boolean; description: string | null }[];
};
export type MapEntryInput = {
  placeName: string;
  description?: string;
  recordId?: string;
  locationId?: string;
  mediaId?: string;
  latitude?: number;
  longitude?: number;
  approximate?: boolean;
  published: boolean;
};
export type ManagedMapEntry = {
  id: string;
  placeName: string;
  description: string | null;
  recordId: string | null;
  recordTitle: string | null;
  locationId: string | null;
  mediaId: string | null;
  mediaStatus: string | null;
  mediaKind: MapMediaKind | null;
  filename: string | null;
  latitude: number | null;
  longitude: number | null;
  approximate: boolean;
  published: boolean;
  visible: boolean;
};

const managedPath = "/api/v1/map";
export const publicMapPath = "/api/v1/public/map/entries";
export const mapEntriesPageSize = 20;
export const mapEntryStatuses = ["published", "draft", "unavailable"] as const;
export type MapEntryStatus = (typeof mapEntryStatuses)[number];

export function mapQuery(limit: number, offset: number, query = "") {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (query.trim()) params.set("q", query.trim());
  return params.toString();
}

export function parseMapBounds(value?: string) {
  if (!value || !/^-?\d{1,3}(?:\.\d{1,5})?(?:,-?\d{1,3}(?:\.\d{1,5})?){3}$/.test(value)) return;
  const [west, south, east, north] = value.split(",").map(Number);
  if (Math.abs(west) > 180 || Math.abs(east) > 180 || Math.abs(south) > 85 || Math.abs(north) > 85
    || south >= north || west === east) return;
  return { west, south, east, north };
}

export function listMapEntries(offset: number, query = "", status?: MapEntryStatus) {
  const params = new URLSearchParams(mapQuery(mapEntriesPageSize, offset, query));
  if (status) params.set("status", status);
  return requestRecordResource(`${managedPath}/entries?${params}`) as Promise<MapList<ManagedMapEntry>>;
}

export function listMapRecords(offset: number, query = "") {
  return requestRecordResource(`${managedPath}/records?${mapQuery(10, offset, query)}`) as Promise<MapList<MapRecord>>;
}

export function getMapRecordOptions(id: string) {
  return requestRecordResource(`${managedPath}/records/${encodeURIComponent(id)}`) as Promise<MapRecordOptions>;
}

export function uploadMapMedia(file: File, rightsStatement: string) {
  return uploadScientificMedia(file, { rightsStatement }, `${managedPath}/uploads`);
}

export function saveMapEntry(input: MapEntryInput, id?: string) {
  const path = id ? `${managedPath}/entries/${encodeURIComponent(id)}` : `${managedPath}/entries`;
  return requestRecordResource(path, id ? "PATCH" : "POST", input, true);
}

export function hideMapEntry(id: string) {
  return requestRecordResource(`${managedPath}/entries/${encodeURIComponent(id)}/hide`, "POST");
}
