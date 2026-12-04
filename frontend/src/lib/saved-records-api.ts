import { requestRecordResource } from "./record-extras-api";

const path = "/api/v1/saved-records";

export type SavedRecord = { stableId: string; slug: string | null; categorySlug: string; title: string | null };

export function listSavedRecords(signal?: AbortSignal) {
  return requestRecordResource(path, "GET", undefined, false, signal) as Promise<{ items: SavedRecord[] }>;
}

export function savedRecord(publicId: string, method: "GET" | "PUT" | "DELETE", signal?: AbortSignal) {
  return requestRecordResource(`${path}/public/${encodeURIComponent(publicId)}`, method, undefined, false, signal) as Promise<{ saved: boolean }>;
}
