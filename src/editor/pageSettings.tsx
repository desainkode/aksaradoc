export const marginPresets = {
  Normal: [2.54, 2.54],
  Narrow: [1.27, 1.27],
  Moderate: [2.54, 1.91],
  Wide: [2.54, 5.08],
} as const;

export type Margins = Record<"top" | "bottom" | "left" | "right", number>;

export function presetMargins(name: keyof typeof marginPresets): Margins {
  const [vertical, horizontal] = marginPresets[name];
  return { top: vertical, bottom: vertical, left: horizontal, right: horizontal };
}


