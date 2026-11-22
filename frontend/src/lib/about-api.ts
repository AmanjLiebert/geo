import { isPublishedAbout, type PublishedAbout } from "./about-content";

export async function getPublishedAbout(): Promise<PublishedAbout | undefined> {
  const base = (process.env.API_INTERNAL_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost").replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/api/v1/editorial/public/about`, {
      cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return;
    const data: unknown = await response.json();
    if (isPublishedAbout(data)) return data;
  } catch {
    return;
  }
}
