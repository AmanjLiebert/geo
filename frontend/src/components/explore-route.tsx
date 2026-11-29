import { notFound, redirect } from "next/navigation";
import { mapPublicCategories, mapPublicRecord, mapPublicRecordDetail } from "@/content/public-explore";
import {
  getPublicRecordBySlug,
  listPublicCategories,
  listPublicRecordPage,
  PublicScientificApiError,
} from "@/lib/public-scientific-api";
import { ExploreBrowser } from "./explore-browser";
import {
  buildExploreHref, clampPage, EXPLORE_PAGE_SIZE, parseExploreQuery, type ExploreSearchParams,
} from "./explore-utils";

// Keep offsets within the public pagination contract.
const MAX_PAGE = Math.floor(100_000 / EXPLORE_PAGE_SIZE) + 1;

export async function ExploreRoute({
  selectedCategorySlug,
  selectedRecordSlug,
  searchParams,
}: {
  selectedCategorySlug?: string;
  selectedRecordSlug?: string;
  searchParams: ExploreSearchParams;
}) {
  const publicCategories = await listPublicCategories();
  const publishedCopy = new Map(publicCategories.map((category) => [category.slug, category]));
  const collections = mapPublicCategories(publicCategories).map((category) => {
    const copy = publishedCopy.get(category.slug);
    return {
      category, count: category.recordCount,
      summary: copy?.summary?.trim(),
      description: copy?.description?.trim(),
    };
  });
  const category = collections.find(({ category }) => category.slug === selectedCategorySlug)?.category;
  if (selectedCategorySlug && !category) notFound();

  const query = parseExploreQuery(searchParams);
  if (!category) return <ExploreBrowser collections={collections} query={query} />;

  const pathname = `/explore/${category.slug}`;
  const collectionQuery = { ...query, image: undefined };
  const page = Math.min(query.page, MAX_PAGE);
  const start = (page - 1) * EXPLORE_PAGE_SIZE;
  const filters = { query: query.q, type: query.type, direct: query.scope === "direct" };

  if (selectedRecordSlug) {
    const detail = await getPublicRecordBySlug(category.slug, selectedRecordSlug).catch((error: unknown) => {
      if (error instanceof PublicScientificApiError && error.status === 404) notFound();
      throw error;
    });
    const bundle = mapPublicRecordDetail(detail, publicCategories);
    const offset = Math.max(0, start - 1);
    const window = await listPublicRecordPage(category.slug, {
      ...filters, offset, limit: EXPLORE_PAGE_SIZE + (offset < start ? 2 : 1),
    });
    const index = window.items.findIndex((record) => record.publicId === detail.publicId);
    const item = (step: number) => {
      const record = index < 0 ? undefined : window.items[index + step];
      if (!record) return;
      const targetPage = Math.floor((offset + index + step) / EXPLORE_PAGE_SIZE) + 1;
      return {
        name: record.title,
        href: buildExploreHref(`${pathname}/${record.slug ?? record.publicId}`, collectionQuery, { page: targetPage }),
      };
    };
    return <ExploreBrowser collections={collections} category={category} query={query}
      bundle={bundle} position={index < 0 ? undefined : offset + index + 1} total={window.total}
      previous={item(-1)} next={item(1)} />;
  }

  const result = await listPublicRecordPage(category.slug, {
    ...filters, offset: start, limit: EXPLORE_PAGE_SIZE, includeTypes: true,
  });
  const lastPage = Math.min(clampPage(Infinity, result.total), MAX_PAGE);
  if (query.page > lastPage) redirect(buildExploreHref(pathname, collectionQuery, { page: lastPage }));
  return <ExploreBrowser collections={collections} category={category} query={query}
    records={result.items.map((record) => mapPublicRecord(record, publicCategories))}
    total={result.total} lastPage={lastPage} recordTypes={result.recordTypes} />;
}
