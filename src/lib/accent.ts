// The accent colors a View can use, shared by the server (which checks a choice) and the page
// (which paints it). Each reads at 4.5:1 or better under white text, since it becomes the
// color of buttons. A fixed set, so no one can pick one that can't be read.
export const ACCENT_COLORS = [
  { key: "blue", label: "Blue", hex: "#1d4ed8" },
  { key: "teal", label: "Teal", hex: "#0f766e" },
  { key: "green", label: "Green", hex: "#15803d" },
  { key: "purple", label: "Purple", hex: "#7e22ce" },
  { key: "rose", label: "Rose", hex: "#be123c" },
  { key: "orange", label: "Orange", hex: "#c2410c" },
  { key: "slate", label: "Slate", hex: "#334155" },
] as const;

export type AccentKey = (typeof ACCENT_COLORS)[number]["key"];

export function isAccentKey(value: unknown): value is AccentKey {
  return ACCENT_COLORS.some((c) => c.key === value);
}

// The hex for a stored key, or null for none or one that's no longer in the set.
export function accentHex(key: string | null | undefined): string | null {
  return ACCENT_COLORS.find((c) => c.key === key)?.hex ?? null;
}
