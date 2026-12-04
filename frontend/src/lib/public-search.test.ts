import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/search/suggestions/route";
import { readPublicSearchFilters, searchPublicArchive } from "./public-search";
import { listPublicResearch } from "./public-research-api";
import { getPublicRecord, listPublicRecords, PublicScientificApiError, type PublicRecordDetail, type PublicRecordSummary } from "./public-scientific-api";

vi.mock("./public-scientific-api", async (importOriginal) => ({
  ...await importOriginal<typeof import("./public-scientific-api")>(),
  getPublicRecord: vi.fn(),
  listPublicRecords: vi.fn(),
}));

vi.mock("./public-research-api", () => ({ listPublicResearch: vi.fn() }));

const record: PublicRecordSummary = {
  publicId: "c0e1423a-9417-471f-93df-ca262de9b7a0",
  slug: "audit-limestone",
  title: "Audit Limestone",
  summary: "Synthetic published specimen.",
  category: { slug: "rocks", name: "Rocks" },
  recordType: "Specimen",
  locale: "en",
  updatedAt: "2026-01-01T00:00:00.000Z",
  publishedAt: "2026-01-01T00:00:00.000Z",
  image: null,
};

describe("public archive search", () => {
  it("returns actual published records and never substitutes a showcase record", async () => {
    vi.mocked(listPublicRecords).mockResolvedValueOnce([record]).mockResolvedValueOnce([]);
    const filters = readPublicSearchFilters(new URLSearchParams("q=Audit+Limestone&type=record"));
    const found = await searchPublicArchive(filters);
    expect(listPublicRecords).toHaveBeenLastCalledWith(undefined, { query: "Audit Limestone", maximum: undefined });
    expect(found.results).toMatchObject([{ title: record.title, href: "/explore/rocks/audit-limestone" }]);
    expect((await searchPublicArchive({ ...filters, q: "calcite" })).results).toEqual([]);
  });

  it("handles filter-only searches with public context and skips withdrawn records", async () => {
    vi.mocked(listPublicRecords).mockResolvedValueOnce([record, { ...record, publicId: "withdrawn", slug: "withdrawn" }]);
    vi.mocked(getPublicRecord)
      .mockResolvedValueOnce({
        ...record, fields: [{ label: "Geological age", value: "Cretaceous", unit: null, dataType: "text" }],
        locations: [{ label: null, visibility: "region_only", regionLabel: "Public region", precisionMetres: null, geometry: null }],
      } as PublicRecordDetail)
      .mockRejectedValueOnce(new PublicScientificApiError("Not found", 404));
    const filters = readPublicSearchFilters(new URLSearchParams("region=Public+region&age=Cretaceous"));
    expect((await searchPublicArchive(filters)).results).toMatchObject([{ title: record.title }]);
  });

  it("distinguishes an unavailable catalogue from a truthful empty result", async () => {
    vi.mocked(listPublicRecords).mockRejectedValueOnce(new PublicScientificApiError("Unavailable", 503));
    const filters = readPublicSearchFilters(new URLSearchParams("q=limestone&type=record"));
    expect(await searchPublicArchive(filters)).toEqual({ results: [], recordsUnavailable: true, researchUnavailable: false });
  });

  it("uses published research in place of sample publications", async () => {
    vi.mocked(listPublicResearch).mockResolvedValueOnce({ items: [{
      publicId: record.publicId, title: "Limestone Research", researchType: "Field report",
      author: "Test author", pageCount: 3, publishedAt: record.publishedAt!,
    }], hasMore: false }).mockResolvedValueOnce({ items: [], hasMore: false });
    const filters = readPublicSearchFilters(new URLSearchParams("q=Limestone&type=research"));
    expect((await searchPublicArchive(filters)).results).toMatchObject([
      { kind: "research", title: "Limestone Research", href: `/research/${record.publicId}` },
    ]);
    expect(listPublicResearch).toHaveBeenLastCalledWith("Limestone", 0);
    expect((await searchPublicArchive({ ...filters, q: "folded landscapes" })).results).toEqual([]);
  });

  it("uses the same published search and a bounded response for header suggestions", async () => {
    vi.mocked(listPublicRecords).mockResolvedValueOnce([record]);
    const response = await GET(new Request("http://localhost/search/suggestions?q=limestone&region=ignored"));
    expect(listPublicRecords).toHaveBeenLastCalledWith(undefined, { query: "limestone", maximum: 5 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      results: [{ kind: "record", slug: "audit-limestone", title: record.title, href: "/explore/rocks/audit-limestone" }],
      recordsUnavailable: false,
    });
  });
});
