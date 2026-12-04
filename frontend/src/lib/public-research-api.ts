import { cache } from "react";
import { publicAssetUrl } from "./public-scientific-api";

const path = "/api/v1/public/research";
const publicIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export type PublicResearch = {
  publicId: string;
  title: string;
  summary?: string | null;
  author: string;
  researchType: string;
  publishedAt: string;
  pageCount: number;
  licence?: string | null;
  version?: number;
};

async function request(endpoint: string) {
  const api = (process.env.API_INTERNAL_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost").replace(/\/$/, "");
  return fetch(`${api}${endpoint}`, { cache: "no-store", headers: { Accept: "application/json" } });
}

export async function listPublicResearch(q: string, offset = 0) {
  const params = new URLSearchParams({ q, offset: String(offset) });
  const response = await request(`${path}?${params}`);
  if (!response.ok) throw new Error("Published research is temporarily unavailable.");
  return response.json() as Promise<{ items: PublicResearch[]; hasMore: boolean }>;
}

export const getPublicResearch = cache(async (id: string): Promise<PublicResearch | null> => {
  if (!publicIdPattern.test(id)) return null;
  const response = await request(`${path}/${id}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Published research is temporarily unavailable.");
  return response.json() as Promise<PublicResearch>;
});

export function publicResearchDocumentEndpoint(id: string) {
  return publicAssetUrl(`${path}/${encodeURIComponent(id)}/page`);
}
