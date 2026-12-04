import type { Metadata } from "next";
import { SearchBrowser } from "@/components/search-browser";
import { PageIntro } from "@/components/site-shell";
import { readPublicSearchFilters, searchPublicArchive } from "@/lib/public-search";

export const metadata: Metadata = { title: "Search", description: "Find published geological records and research in Geo-Kurdistan.", alternates: { canonical: "/search" } };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const filters = readPublicSearchFilters(params);
  const filtered = Object.values(filters).some(Boolean);
  const data = filtered ? await searchPublicArchive(filters) : { results: [], recordsUnavailable: false, researchUnavailable: false };

  return <main id="main-content" className="visitor-search" tabIndex={-1}>
    <PageIntro eyebrow="Global discovery" title="Search the geological archive" description="Find published records or choose Research in the content type filter to search by title, author, or research type." />
    <SearchBrowser filters={filters} {...data} />
  </main>;
}
