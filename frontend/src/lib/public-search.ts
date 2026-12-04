import type { SearchResult } from "@/content/types";
import { listPublicResearch } from "./public-research-api";
import {
  getPublicRecord,
  listPublicRecords,
  publicAssetUrl,
  PublicScientificApiError,
  type PublicRecordDetail,
} from "./public-scientific-api";

export function readPublicSearchFilters(params: URLSearchParams) {
  const read = (key: string) => (params.get(key) ?? "").replace(/\p{Cc}/gu, "").trim().slice(0, 120);
  const type = read("type");
  return {
    q: read("q"),
    type: type === "record" || type === "research" ? type : "",
    region: read("region"),
    age: read("age"),
    formation: read("formation"),
  };
}

export type PublicSearchFilters = ReturnType<typeof readPublicSearchFilters>;

function matches(value: string, query: string) {
  return value.toLocaleLowerCase("en").includes(query.toLocaleLowerCase("en"));
}

function matchesContext(record: PublicRecordDetail, filters: PublicSearchFilters) {
  const matchField = (label: RegExp, query: string) => !query || record.fields.some((field) =>
    label.test(field.label) && matches(String(field.value ?? ""), query));

  return (!filters.region || record.locations.some((location) =>
    matches(location.regionLabel ?? "", filters.region))) &&
    matchField(/\bage\b|\bperiod\b/i, filters.age) &&
    matchField(/\bformation\b/i, filters.formation);
}

async function findRecords(filters: PublicSearchFilters, maximum?: number) {
  const hasContext = Boolean(filters.region || filters.age || filters.formation);
  const records = await listPublicRecords(undefined, { query: filters.q, maximum: hasContext ? undefined : maximum });
  if (!hasContext) return records;

  const filtered = [];
  for (let index = 0; index < records.length; index += 8) {
    const batch = await Promise.all(records.slice(index, index + 8).map(async (record) => {
      try {
        return matchesContext(await getPublicRecord(record.publicId), filters) ? record : null;
      } catch (error) {
        if (error instanceof PublicScientificApiError && error.status === 404) return null;
        throw error;
      }
    }));
    filtered.push(...batch.filter((record) => record !== null));
  }
  return filtered;
}

export async function searchPublicArchive(filters: PublicSearchFilters, maximum?: number) {
  const results: SearchResult[] = [];
  let recordsUnavailable = false;
  let researchUnavailable = false;
  if (filters.type !== "research") {
    try {
      for (const record of await findRecords(filters, maximum)) {
        const slug = record.slug ?? record.publicId;
        results.push({
          kind: "record",
          slug,
          title: record.title,
          context: `${record.recordType} · ${record.category.name}`,
          summary: record.summary ?? "Published geological record.",
          href: `/explore/${record.category.slug}/${slug}`,
          image: { src: record.image ? publicAssetUrl(record.image.viewEndpoint) : "", alt: "", caption: "" },
        });
      }
    } catch {
      recordsUnavailable = true;
    }
  }
  if (filters.type === "research" && !filters.region && !filters.age && !filters.formation) {
    try {
      const publications = [];
      let hasMore = false;
      do {
        const page = await listPublicResearch(filters.q, publications.length);
        publications.push(...page.items);
        hasMore = page.hasMore && page.items.length > 0 && publications.length < (maximum ?? 100);
      } while (hasMore);
      for (const publication of publications.slice(0, maximum ?? 100)) {
        results.push({
          kind: "research",
          slug: publication.publicId,
          title: publication.title,
          context: publication.researchType,
          summary: publication.author,
          href: `/research/${publication.publicId}`,
          image: { src: "", alt: "", caption: "" },
        });
      }
    } catch {
      researchUnavailable = true;
    }
  }
  return { results, recordsUnavailable, researchUnavailable };
}
