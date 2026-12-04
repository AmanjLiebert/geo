import { parseResearchLibrary, readResearchId, researchLibraryHref } from "@/lib/research-library-api";
import { ResearchEditor } from "../research-editor";

export default async function EditResearchPage({ searchParams }: PageProps<"/dashboard/research/edit">) {
  const query = await searchParams;
  const filters = parseResearchLibrary(query);
  const id = readResearchId(query.id);
  return <ResearchEditor key={id ?? "missing"} id={id} backHref={researchLibraryHref(filters)} archived={filters.status === "archived"} />;
}
