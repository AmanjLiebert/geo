import { mapQuery, publicMapPath, type MapBrowseOptions, type MapEntry, type MapList } from "./visitor-map-api";

export async function listPublicMapEntries(limit: number, offset = 0, query = "", options: MapBrowseOptions = {}): Promise<MapList<MapEntry> | null> {
  const base = (process.env.API_INTERNAL_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost").replace(/\/$/, "");
  const params = new URLSearchParams(mapQuery(limit, offset, query));
  for (const [name, value] of Object.entries(options)) if (value) params.set(name, value);
  try {
    const response = await fetch(`${base}${publicMapPath}?${params}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!Array.isArray(data?.items) || typeof data.hasMore !== "boolean") return null;
    return data;
  } catch {
    return null;
  }
}
