import { describe, expect, it } from "vitest";
import { accountReturnTo, accountSignInHref } from "./account-return";

describe("account return destinations", () => {
  it("preserves the supported task location and its filters", () => {
    for (const path of ["/research/submit", "/account/saved", "/dashboard/research/review/123?page=2",
      "/dashboard/records/edit?id=123&returnTo=%2Fdashboard%2Frecords%3Fpage%3D2",
      "/explore/rocks/granite?q=field%20notes#record-sources"]) {
      expect(accountReturnTo(path)).toBe(path);
      expect(new URL(accountSignInHref(path), "https://example.test").searchParams.get("returnTo")).toBe(path);
    }
  });

  it("falls back to Account for malformed, external, or unsupported destinations", () => {
    for (const path of ["", "//example.test/dashboard", "https://example.test/explore", "/\\example.test",
      "/dashboard/../account", "/explore/%2e%2e", "/dashboard%2Frecords", "/account", "/api/v1/auth/me", ["/dashboard"]]) {
      expect(accountReturnTo(path)).toBeNull();
    }
    expect(accountSignInHref("/")).toBe("/account");
  });
});
