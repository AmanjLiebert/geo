import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { starterAbout } from "@/lib/about-content";
import { AboutArticle } from "./about-article";

describe("About article", () => {
  it("renders approved copy, profile links and a separate website email", () => {
    const html = renderToStaticMarkup(<AboutArticle content={{
      ...starterAbout,
      contactEmail: "hello@example.org",
      profiles: [{ name: "Public teacher", description: "Field instructor", email: "teacher@example.org", link: "https://example.org/teacher" }],
    }} />);
    expect(html).toContain("<h1>About Geo-Kurdistan</h1>");
    expect(html).toContain("Geological Testing and Services");
    expect(html).toContain("Public teacher");
    expect(html).toContain('href="mailto:teacher@example.org"');
    expect(html).toContain('href="mailto:hello@example.org"');
    expect(html).toContain('href="https://example.org/teacher"');
  });

  it("omits empty sections and unsafe profile links in preview", () => {
    const html = renderToStaticMarkup(<AboutArticle preview content={{
      ...starterAbout,
      activities: [], activitiesIntro: "", contactEmail: "",
      profiles: [{ name: "Public teacher", description: "<script>alert(1)</script>", email: "", link: "javascript:alert(1)" }],
    }} />);
    expect(html).toContain("<h2>About Geo-Kurdistan</h2>");
    expect(html).not.toContain("What We Do");
    expect(html).not.toContain("Contact Geo-Kurdistan");
    expect(html).not.toContain("href=\"javascript:");
    expect(html).toContain("&lt;script&gt;");
  });
});
