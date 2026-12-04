import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { mapPublicCategories, mapPublicRecordDetail } from "@/content/public-explore";
import type { PublicCategory, PublicRecordDetail } from "@/lib/public-scientific-api";
import { ExploreBrowser } from "./explore-browser";
import { AuthProvider } from "./auth-provider";
import { parseExploreQuery } from "./explore-utils";

const root: PublicCategory = {
  slug: "rocks", parentSlug: null, name: "Rocks", summary: "Browse specimen records.", description: "Published rock samples.",
  recordsAllowed: true, recordCount: 1, locale: "en", image: null,
};
const child: PublicCategory = { ...root, slug: "igneous", parentSlug: "rocks", name: "Igneous rocks", summary: null };
const detail: PublicRecordDetail = {
  publicId: "259a10d9-68c8-4d74-932f-0e75cf8b2fe1",
  slug: "granite",
  title: "Granite sample",
  summary: "Granite summary.",
  description: "Description of the specimen.",
  category: { slug: child.slug, name: child.name },
  recordType: "Rock specimen",
  locale: "en",
  publishedAt: "2026-10-01T12:00:00.000Z",
  updatedAt: "2026-10-01T12:00:00.000Z",
  image: null,
  fields: [{ label: "Observed structures", dataType: "multi_choice", unit: null, value: ["A", "B"] }],
  locations: [],
  references: [{
    sourceType: "journal", authors: [], title: "Field guide", publication: null, year: null, identifier: null,
    pagesOrFigure: null, url: "https://example.org/guide", rightsStatement: null, evidenceKind: "supporting",
  }],
  media: [{
    id: "5bc818de-f1a9-4f8b-8f3b-f8f65a3e9f12", kind: "document", purpose: "supporting_document",
    caption: "Field notebook", description: null, altText: null, isPrimary: false,
    rightsStatement: "Public educational use", licence: null, credit: null, viewEndpoint: null,
  }],
  relatedRecords: [],
};

const publicCategories = [root, child];
const collections = mapPublicCategories(publicCategories).map((category, index) => ({
  category,
  count: category.recordCount,
  summary: publicCategories[index].summary ?? undefined,
  description: publicCategories[index].description ?? undefined,
}));

describe("visitor record reading path", () => {
  it("keeps the authored data, evidence and filtered return link in the rendered reader", () => {
    const bundle = mapPublicRecordDetail(detail, [root, child]);
    const reader = createElement(ExploreBrowser, {
      collections, category: collections[0].category,
      query: parseExploreQuery({ q: "granite", page: "2" }),
      bundle, position: 2, total: 3,
      next: { name: "Next sample", href: "/explore/rocks/next?q=granite" },
    });
    const html = renderToStaticMarkup(createElement(AuthProvider, null, reader));
    expect(html).toContain('<h1 id="record-title">Granite sample</h1>');
    expect(html).toContain("Description of the specimen.");
    expect(html).toContain("Observed structures");
    expect(html).toContain("<li>A</li><li>B</li>");
    expect(html).toContain("Field notebook");
    expect(html).toContain("Preview unavailable online.");
    expect(html).toContain('href="#record-sources"');
    expect(html).toContain('href="https://example.org/guide"');
    expect(html).toContain('href="/explore/rocks?q=granite&amp;page=2"');
    expect(html).toContain("Next sample");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('aria-label="Breadcrumb"');
  });

  it("uses compact links for categories with no published images", () => {
    const bundle = mapPublicRecordDetail(detail, [root, child]);
    const html = renderToStaticMarkup(createElement(ExploreBrowser, {
      collections, category: collections[0].category, query: parseExploreQuery({}),
      records: [bundle.record], total: 1,
    }));
    expect(html).toContain('href="/explore/igneous"');
    expect(html).toContain('href="/explore/rocks/granite"');
    expect(html).toContain("Open record");
    expect(html).not.toContain("Open collection");
    expect(html).toContain('aria-label="Record scope"');
    expect(html).toContain('href="/explore/rocks?scope=direct"');
    expect(html).toContain("Published rock samples.");
    expect(html).toContain("Back to collections");
    expect(html).toContain('href="#catalog-results-title"');
    expect(html.indexOf("Published rock samples.")).toBeLessThan(html.indexOf("Subcategories"));
    expect(html).not.toContain("<details");
    expect(html).not.toContain('aria-label="Breadcrumb"');
    expect(html).not.toContain('type="search"');
    expect(html.match(/Rock specimen · Igneous rocks/g)).toHaveLength(1);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("catalog-media-placeholder");
    expect(readFileSync(new URL("./explore-visitor.module.css", import.meta.url), "utf8"))
      .toContain(".evidenceFrame img { object-fit: contain; }");
  });

  it("shows the published summary beside the collection name on Explore", () => {
    const html = renderToStaticMarkup(createElement(ExploreBrowser, { collections, query: parseExploreQuery({}) }));
    expect(html).toContain('href="/explore/rocks"');
    expect(html).toContain('<h2 id="category-title-rocks">Rocks</h2>');
    expect(html).toContain("Open collection");
    expect(html).toContain("1 record");
    expect(html).toContain("Browse specimen records.");
    expect(html).not.toContain("Published rock samples.");
  });
});
