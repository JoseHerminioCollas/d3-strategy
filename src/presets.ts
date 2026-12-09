// The data sets and chart sizes the demo can show. Like the chart registry
// (src/charts/registry.ts), each entry has a label for the UI.
import type { ChartSize } from "@charts/contract";

export const datasets = {
  sample: {
    label: "Sample",
    values: [0, 1, 1, 1, 1, 20, 2, 90, 4, 6, 4, 4, 60, 100],
  },
  scores: {
    label: "Test scores",
    values: [
      52, 58, 61, 63, 65, 66, 68, 69, 70, 71, 72, 72, 73, 74, 75, 76, 77, 78,
      79, 81, 82, 84, 86, 89, 93,
    ],
  },
  temperatures: {
    label: "Temperatures (°C)",
    values: [-8, -5, -3, 0, 2, 5, 9, 12, 15, 17, 16, 13, 8, 3, -2, -6],
  },
} satisfies Record<string, { label: string; values: number[] }>;

export type DatasetKey = keyof typeof datasets;

export const sizes = {
  small: { label: "Small", size: { width: 240, height: 240 } },
  medium: { label: "Medium", size: { width: 360, height: 360 } },
  wide: { label: "Wide", size: { width: 600, height: 300 } },
} satisfies Record<string, { label: string; size: ChartSize }>;

export type SizeKey = keyof typeof sizes;

/** How the demo animation changes the data. */
export const animation = {
  /** Time between updates, in milliseconds. */
  intervalMs: 3000,
  /** Each update moves every value by a random whole step up to this size, up or down. */
  maxStep: 5,
};
