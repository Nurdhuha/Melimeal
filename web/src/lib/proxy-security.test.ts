import { describe, expect, it } from "vitest";
import { isValidProxyPathSegments } from "./proxy-security";

describe("API proxy path validation", () => {
  it("accepts clean API path segments", () => {
    expect(isValidProxyPathSegments(["health"])).toBe(true);
    expect(isValidProxyPathSegments(["meal-plans", "123e4567-e89b-12d3", "swap"])).toBe(true);
  });

  it("rejects traversal, empty, or unsafe path segments", () => {
    expect(isValidProxyPathSegments([])).toBe(false);
    expect(isValidProxyPathSegments(["..", "etc", "passwd"])).toBe(false);
    expect(isValidProxyPathSegments(["auth", "login%2f.."])).toBe(false);
    expect(isValidProxyPathSegments(["auth", "login.json"])).toBe(false);
  });
});
