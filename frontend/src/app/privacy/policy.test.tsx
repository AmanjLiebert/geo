import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublishedAbout } from "@/lib/about-api";
import { starterAbout } from "@/lib/about-content";
import TermsPage from "../terms/page";
import PrivacyPage from "./page";

vi.mock("@/lib/about-api", () => ({ getPublishedAbout: vi.fn() }));

afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

describe("public policies", () => {
  it("addresses a deletion request to the published project contact", async () => {
    vi.mocked(getPublishedAbout).mockResolvedValue({
      content: { ...starterAbout, contactEmail: "privacy+archive@example.org" },
      publishedAt: "2026-11-29T00:00:00.000Z",
    });

    const html = renderToStaticMarkup(await PrivacyPage());
    expect(html).toContain('id="account-deletion"');
    expect(html).toContain('href="mailto:privacy%2Barchive@example.org?subject=Geo-Kurdistan%20account%20deletion%20request"');
  });

  it("shows the contact fallback if the published contact is unavailable", async () => {
    vi.stubEnv("PRIVACY_CONTACT_EMAIL", "");
    const html = renderToStaticMarkup(await PrivacyPage());
    expect(html).toContain("The privacy contact is temporarily unavailable.");
    expect(html).not.toContain("mailto:");
  });

  it("keeps the deletion address available independently of About and explains submissions", async () => {
    vi.stubEnv("PRIVACY_CONTACT_EMAIL", "privacy@example.test");
    const html = renderToStaticMarkup(await PrivacyPage());
    expect(html).toContain('href="mailto:privacy@example.test?subject=Geo-Kurdistan%20account%20deletion%20request"');
    expect(html).toContain('id="research-submissions"');
    expect(getPublishedAbout).not.toHaveBeenCalled();
  });
  it("links from terms to privacy and collection credits", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/image-credits"');
  });
});
