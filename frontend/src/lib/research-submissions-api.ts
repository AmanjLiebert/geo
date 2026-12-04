import { buildDashboardUrl } from "./dashboard-api";
import { requestRecordResource } from "./record-extras-api";

export type ResearchMetadata = { title: string; researchType: string; author: string; summary?: string | null };
export type ResearchSubmission = ResearchMetadata & {
  id: string;
  createdAt: string;
  feedback: string | null;
  decision: "approved" | "rejected" | null;
  mediaStatus: "pending" | "quarantined" | "processing" | "approved" | "rejected" | "failed" | "archived";
  pageCount: number;
  publicId: string | null;
  publicationStatus: "published" | "archived" | null;
  canReusePdf?: boolean;
  submitter?: { name: string | null; email: string | null };
};

export const researchPageSize = 20;
export const researchFileLimit = 10 * 1024 * 1024;
const ownPath = "/api/v1/research-submissions";
const reviewPath = "/api/v1/research-review";

type UploadTicket = { id: string; uploadUrl: string; requiredHeaders: Record<string, string> };

export function listResearchSubmissions(offset: number, review: boolean, signal?: AbortSignal) {
  return requestRecordResource(`${review ? reviewPath : `${ownPath}/mine`}?offset=${offset}`, "GET", undefined, false, signal) as Promise<{
    items: ResearchSubmission[];
    hasMore: boolean;
  }>;
}

export function getResearchReview(id: string, signal?: AbortSignal) {
  return requestRecordResource(`${reviewPath}/${encodeURIComponent(id)}`, "GET", undefined, false, signal) as Promise<ResearchSubmission>;
}

export function getOwnResearchSubmission(id: string, signal?: AbortSignal) {
  return requestRecordResource(`${ownPath}/mine/${encodeURIComponent(id)}`, "GET", undefined, false, signal) as Promise<ResearchSubmission>;
}

export function canReplaceResearchSubmission(item: ResearchSubmission) {
  return item.decision === "rejected" || (!item.decision && ["pending", "rejected", "failed", "archived"].includes(item.mediaStatus));
}

export function confirmResearchUpload(id: string) {
  return requestRecordResource(`${ownPath}/${encodeURIComponent(id)}/confirm`, "POST", undefined, true);
}

export function resubmitResearchWithExistingPdf(id: string, input: ResearchMetadata) {
  return requestRecordResource(`${ownPath}/${encodeURIComponent(id)}/resubmit-existing`, "POST", {
    ...input,
    publishPermission: true,
  }, true);
}

export async function uploadResearchPdf(input: ResearchMetadata, file: File, previousId: string | undefined, onReserved: (id: string) => void) {
  const path = previousId ? `${ownPath}/${encodeURIComponent(previousId)}/resubmit` : ownPath;
  const ticket = await requestRecordResource(path, "POST", {
    ...input,
    filename: file.name,
    byteSize: file.size,
    publishPermission: true,
  }, true) as UploadTicket;
  onReserved(ticket.id);
  const response = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: ticket.requiredHeaders,
    body: file,
    credentials: "omit",
  }).catch(() => null);
  if (!response?.ok) throw new Error("The PDF transfer did not confirm. Check the existing upload in My Submissions if the transfer finished, or replace the PDF to send it again.");
  await confirmResearchUpload(ticket.id);
}

export function decideResearch(id: string, action: "approve" | "reject", input: ResearchMetadata | { feedback: string }) {
  return requestRecordResource(`${reviewPath}/${encodeURIComponent(id)}/${action}`, "POST",
    action === "approve" ? { ...input, publicationChecksComplete: true } : input, true);
}

export function reviewDocumentEndpoint(id: string) {
  return buildDashboardUrl(`${reviewPath}/${encodeURIComponent(id)}/page`, {});
}

export function ownResearchDocumentEndpoint(id: string) {
  return buildDashboardUrl(`${ownPath}/mine/${encodeURIComponent(id)}/page`, {});
}
