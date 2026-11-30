import { describe, expect, it } from "vitest";
import { cleanDomainInput, hostOf, normalizeDomain } from "./views.js";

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

describe("cleanDomainInput", () => {
  it("cleans what an admin might paste down to the domain", () => {
    for (const pasted of [
      "https://Updates.Example.org/news/?a=1#x",
      " updates.example.org. ",
      "updates.example.org:8443/",
      "user@Updates.Example.org",
      "//updates.example.org/",
    ]) {
      expect(cleanDomainInput(pasted), pasted).toBe("updates.example.org");
    }
  });

  it("refuses what isn't a domain, with a message that never repeats the input", () => {
    const bad: unknown[] = [
      "", "   ", 5, {}, null, "localhost", "192.168.1.1", "my domain.example.org", "updates\n.example.org",
      "up_dates.example.org", "bücher.example.org", "x".repeat(301),
    ];
    for (const input of bad) {
      let message = "";
      try {
        cleanDomainInput(input);
      } catch (err) {
        message = (err as Error).message;
        expect((err as { status?: number }).status).toBe(400);
      }
      expect(message, String(input)).not.toBe("");
      if (typeof input === "string" && input.trim()) expect(message).not.toContain(input.trim());
    }
  });
});
