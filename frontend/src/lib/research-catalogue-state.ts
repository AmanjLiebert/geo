export const publicResearchPageSize = 20;
export const publicResearchMaxOffset = 100_000;

export type ResearchCatalogueState = {
  q: string;
  offset: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function cleanText(value: SearchParams[string], limit: number) {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/\p{Cc}/gu, "").trim()).slice(0, limit).join("");
}

export function parseResearchCatalogue(query: SearchParams): ResearchCatalogueState {
  const offset = typeof query.offset === "string" && /^\d+$/.test(query.offset) ? Number(query.offset) : 0;
  return {
    q: cleanText(query.q, 120) || cleanText(query.type, 100),
    offset: Number.isSafeInteger(offset) && offset <= publicResearchMaxOffset
      ? Math.floor(offset / publicResearchPageSize) * publicResearchPageSize : 0,
  };
}

export function researchCatalogueHref(path: string, { q, offset }: ResearchCatalogueState) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (offset > 0) params.set("offset", String(offset));
  return params.size ? `${path}?${params}` : path;
}
