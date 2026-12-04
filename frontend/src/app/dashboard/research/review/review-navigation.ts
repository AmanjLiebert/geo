import { researchPageSize } from "@/lib/research-submissions-api";

const reviewPath = "/dashboard/research/review";

export function parseReviewQueuePage(value: string | string[] | undefined) {
  const page = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : 1;
  return Number.isSafeInteger(page) && page >= 1 && (page - 1) * researchPageSize <= 100_000 ? page : 1;
}

export function reviewQueueHref(page: number, id?: string) {
  return `${reviewPath}${id ? `/${encodeURIComponent(id)}` : ""}${page > 1 ? `?page=${page}` : ""}`;
}
