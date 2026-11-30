import { describe, expect, it } from "vitest";
import { ACCENT_COLORS, accentHex, isAccentKey } from "./accent.js";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("accent colors", () => {
  it("each reads at 4.5:1 under white text", () => {
    for (const { key, hex } of ACCENT_COLORS) {
      const ratio = 1.05 / (luminance(hex) + 0.05);
      expect(ratio, key).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("knows its keys", () => {
    expect(isAccentKey("blue")).toBe(true);
    expect(isAccentKey("#ff0000")).toBe(false);
    expect(accentHex("teal")).toBe("#0f766e");
    expect(accentHex("nope")).toBeNull();
    expect(accentHex(null)).toBeNull();
  });
});
