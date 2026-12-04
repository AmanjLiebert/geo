import { parseReviewQueuePage } from "./review-navigation";
import { ResearchReviewQueue } from "./research-review-queue";

export default async function ResearchReviewPage({ searchParams }: PageProps<"/dashboard/research/review">) {
  const page = parseReviewQueuePage((await searchParams).page);
  return <ResearchReviewQueue key={page} page={page} />;
}
