import { notFound } from "next/navigation";
import { readResearchId } from "@/lib/research-library-api";
import { parseReviewQueuePage, reviewQueueHref } from "../review-navigation";
import { ResearchReview } from "../research-review";

export default async function ResearchReviewDetailPage({ params, searchParams }: PageProps<"/dashboard/research/review/[id]">) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = readResearchId(route.id);
  if (!id) notFound();
  return <ResearchReview id={id} backHref={reviewQueueHref(parseReviewQueuePage(query.page))} />;
}
