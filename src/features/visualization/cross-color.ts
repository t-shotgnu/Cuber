export const crossColors = ["white", "yellow", "green", "blue", "red", "orange"] as const;
export type CrossColor = (typeof crossColors)[number];

export const defaultCrossColor: CrossColor = "white";
const sideRotations: Partial<Record<CrossColor, string>> = {
  green: "x'", blue: "x", red: "z", orange: "z'",
};

export const crossColorOptions = crossColors.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1) + (value === defaultCrossColor ? " (default)" : ""),
  tone: `cross-${value}`,
}));

export function isCrossColor(value: string | null): value is CrossColor {
  return value !== null && crossColors.some((color) => color === value);
}

// Rotation that brings a chosen face to D. The 3D viewer's default color scheme
// has yellow at D; the 2D CFOP diagrams use the usual white-at-D orientation.
export function rotationToBottom(color: CrossColor, currentBottom: "white" | "yellow"): string {
  if (color === currentBottom) return "";
  if (color === (currentBottom === "white" ? "yellow" : "white")) return "x2";
  return sideRotations[color] ?? "";
}
