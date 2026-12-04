import type { ResearchStatus } from "./dashboard-api";
import { requestRecordResource } from "./record-extras-api";
import type { ResearchMetadata } from "./research-submissions-api";

export const researchLibraryPath = "/dashboard/research";
export const libraryPageSize = 25;
export const researchLibraryStatuses = ["active", "published", "in_review", "draft", "archived"] as const;
export const researchLibrarySorts = ["recent", "title"] as const;
const apiPath = "/api/v1/research";

export type ResearchLibraryFilters = {
  q: string;
  status: (typeof researchLibraryStatuses)[number];
  sort: (typeof researchLibrarySorts)[number];
  page: number;
};

export type ManagedResearch = {
  id: string;
  title: string | null;
  summary?: string | null;
  researchType: string | null;
  author: string | null;
  doi: string | null;
  status: ResearchStatus;
  publicId: string | null;
  updatedAt: string;
  canManage: boolean;
  version: number;
};

export function parseResearchLibrary(query: Record<string, string | string[] | undefined>): ResearchLibraryFilters {
  const q = typeof query.q === "string" ? query.q.replace(/\p{Cc}/gu, "").trim().slice(0, 120) : "";
  const status = researchLibraryStatuses.find((value) => value === query.status) ?? "active";
  const sort = researchLibrarySorts.find((value) => value === query.sort) ?? "recent";
  const page = typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  return { q, status, sort, page: Number.isSafeInteger(page) && page > 0 && (page - 1) * libraryPageSize <= 100_000 ? page : 1 };
}

export function researchLibraryHref(filters: ResearchLibraryFilters, id?: string) {
  const params = new URLSearchParams();
  if (id) params.set("id", id);
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "active") params.set("status", filters.status);
  if (filters.sort !== "recent") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  return `${researchLibraryPath}${id ? "/edit" : ""}${params.size ? `?${params}` : ""}`;
}

export function readResearchId(id: string | string[] | undefined) {
  return typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

export function listResearchLibrary(filters: ResearchLibraryFilters, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: filters.q, status: filters.status, sort: filters.sort,
    limit: String(libraryPageSize), offset: String((filters.page - 1) * libraryPageSize) });
  return requestRecordResource(`${apiPath}/library?${params}`, "GET", undefined, false, signal) as Promise<{
    items: ManagedResearch[];
    total: number;
    limit: number;
    offset: number;
  }>;
}

export function getManagedResearch(id: string, signal?: AbortSignal) {
  return requestRecordResource(`${apiPath}/library/${encodeURIComponent(id)}`, "GET", undefined, false, signal) as Promise<ManagedResearch>;
}

export function saveManagedResearch(id: string, version: number, input: ResearchMetadata) {
  return requestRecordResource(`${apiPath}/library/${encodeURIComponent(id)}`, "PATCH", { ...input, version }, true) as Promise<ManagedResearch>;
}

export function changeResearchLifecycle(id: string, version: number, action: "archive" | "restore") {
  const segment = encodeURIComponent(id);
  const path = action === "archive" ? `${apiPath}/${segment}/archive` : `${apiPath}/library/${segment}/restore`;
  return requestRecordResource(path, "POST", { version }, true);
}
