import { describe, expect, it } from "vitest";
import { hostOf, normalizeDomain } from "./views.js";

describe("hostOf", () => {
  it("lowercases and drops the port", () => {
    expect(hostOf({ headers: { host: "Updates.Example.ORG:443" } })).toBe("updates.example.org");
    expect(hostOf({ headers: {} })).toBe("");
  });
});

describe("normalizeDomain", () => {
  it("accepts a hostname and lowercases it", () => {
    expect(normalizeDomain(" Updates.Example.org ")).toBe("updates.example.org");
  });

  it("refuses anything that isn't a plain hostname", () => {
    for (const bad of ["localhost", "127.0.0.1", "example.org.", "https://example.org", "example.org/x", "example.org:3000", "-a.example.org", "a..org", ""]) {
      expect(() => normalizeDomain(bad), bad).toThrow();
    }
  });
});
