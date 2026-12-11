// The data sets and chart sizes the demo can show. Like the chart registry
// (src/charts/registry.ts), each entry has a label for the UI. Each data set
// is tagged with its shape (src/charts/shapes.ts), and is offered only to
// charts that draw that shape.
import type { ChartSize } from "@charts/contract";
import type { ChartType, OptionsOf } from "@charts/registry";
import type { Shape, Shapes } from "@charts/shapes";

/** A data set entry: its data must match the entry's shape. */
type DatasetEntry = {
  [S in Shape]: { label: string; shape: S; data: Shapes[S] };
}[Shape];

export const datasets = {
  sample: {
    label: "Sample",
    shape: "numbers",
    data: [0, 1, 1, 1, 1, 20, 2, 90, 4, 6, 4, 4, 60, 100],
  },
  scores: {
    label: "Test scores",
    shape: "numbers",
    data: [
      52, 58, 61, 63, 65, 66, 68, 69, 70, 71, 72, 72, 73, 74, 75, 76, 77, 78,
      79, 81, 82, 84, 86, 89, 93,
    ],
  },
  temperatures: {
    label: "Temperatures (°C)",
    shape: "numbers",
    data: [-8, -5, -3, 0, 2, 5, 9, 12, 15, 17, 16, 13, 8, 3, -2, -6],
  },
  fruit: {
    label: "Fruit sales",
    shape: "labelled",
    data: [
      { label: "Apples", value: 30 },
      { label: "Bananas", value: 45 },
      { label: "Cherries", value: 12 },
      { label: "Dates", value: 8 },
      { label: "Figs", value: 20 },
    ],
  },
  visitors: {
    label: "Visitors per day",
    shape: "labelled",
    data: [
      { label: "Mon", value: 120 },
      { label: "Tue", value: 98 },
      { label: "Wed", value: 105 },
      { label: "Thu", value: 130 },
      { label: "Fri", value: 160 },
      { label: "Sat", value: 210 },
      { label: "Sun", value: 190 },
    ],
  },
} satisfies Record<string, DatasetEntry>;

export type DatasetKey = keyof typeof datasets;

export const sizes = {
  small: { label: "Small", size: { width: 240, height: 240 } },
  medium: { label: "Medium", size: { width: 360, height: 360 } },
  wide: { label: "Wide", size: { width: 600, height: 300 } },
} satisfies Record<string, { label: string; size: ChartSize }>;

export type SizeKey = keyof typeof sizes;

/**
 * The options each chart type is drawn with. Charts hold no defaults
 * (CONTRACT.md rule 4), so these are their only values. The label is
 * added per chart from `messages`.
 */
export const chartOptions: {
  [K in ChartType]: Omit<OptionsOf<K>, "label">;
} = {
  histogram: { margin: 30, duration: 750, thresholds: 5 },
  line: { margin: 30, duration: 750 },
  bar: { margin: 30, duration: 750 },
};

/** Text the app builds from data, kept here so a locale can replace it. */
export const messages = {
  /** The chart's accessible name, such as "Histogram of 14 values". */
  chartName: (chart: string, count: number) => `${chart} of ${count} values`,
};

/** How the demo animation changes the data. */
export const animation = {
  /** Time between updates, in milliseconds. */
  intervalMs: 3000,
  /** Each update moves every value by a random whole step up to this size, up or down. */
  maxStep: 5,
};
