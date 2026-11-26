import { readPublicSearchFilters, searchPublicArchive } from "@/lib/public-search";

export async function GET(request: Request) {
  const source = new URL(request.url).searchParams;
  const filters = readPublicSearchFilters(new URLSearchParams({ q: source.get("q") ?? "" }));
  const { results, recordsUnavailable } = filters.q.length > 1
    ? await searchPublicArchive(filters, 5)
    : { results: [], recordsUnavailable: false };
  return Response.json({
    results: results.slice(0, 5).map(({ kind, slug, title, href }) => ({ kind, slug, title, href })),
    recordsUnavailable,
  }, { headers: { "Cache-Control": "no-store" } });
}
