import { describe, expect, it } from "vitest";
import { buildExploreHref, clampPage, parseExploreQuery, serializeExploreQuery } from "./explore-utils";

describe("explore view utilities", () => {
  it("parses and serializes the supported filters, page, and image", () => {
    const state = parseExploreQuery({
      q: "  calcite  ", type: "Rock specimen", scope: "direct", region: "Erbil", page: "2", image: "1",
    });
    expect(serializeExploreQuery(state)).toBe("q=calcite&type=Rock+specimen&page=2&scope=direct&image=1");
    expect(parseExploreQuery({ page: "-9", image: "nope", scope: "all" })).toMatchObject({
      page: 1, image: undefined,
    });
  });

  it("builds stable links while allowing state changes", () => {
    const state = parseExploreQuery({ q: "fold", page: "2" });
    expect(buildExploreHref("/explore/formations", state, { page: 1, type: "Formation reference" }))
      .toBe("/explore/formations?q=fold&type=Formation+reference");
  });

  it("clamps impossible pages against the API result count", () => {
    expect(clampPage(99, 8)).toBe(2);
    expect(clampPage(4, 0)).toBe(1);
  });
});
