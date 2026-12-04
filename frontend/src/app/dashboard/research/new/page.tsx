import { readResearchId } from "@/lib/research-library-api";
import { ResearchUpload } from "../research-upload";

export default async function NewResearchPage({ searchParams }: PageProps<"/dashboard/research/new">) {
  const { revision } = await searchParams;
  const id = readResearchId(revision);
  return <ResearchUpload key={id ?? "new"} id={id} invalid={revision !== undefined && id === null} />;
}
