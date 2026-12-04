import { parseResearchLibrary } from "@/lib/research-library-api";
import { ResearchLibrary } from "./research-library";

export default async function DashboardResearchPage({ searchParams }: PageProps<"/dashboard/research">) {
  const filters = parseResearchLibrary(await searchParams);
  return <ResearchLibrary key={JSON.stringify(filters)} filters={filters} />;
}
