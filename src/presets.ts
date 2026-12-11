// The data sets and chart sizes the demo can show. Like the chart registry
// (src/charts/registry.ts), each entry has a label for the UI. Each data set
// is tagged with its shape (src/charts/shapes.ts), and is offered only to
// charts that draw that shape. Data sets from goatstone/d3-frame: line
// quality, letter frequency.
import type { ChartSize } from "@charts/contract";
import type { ChartType, OptionsOf } from "@charts/registry";
import type { DatedValue, Shape, ShapedData, Shapes } from "@charts/shapes";

/**
 * A data set entry: its data must match the entry's shape. `maxStep`
 * replaces `animation.maxStep` for data whose values need a smaller or
 * larger step.
 */
type DatasetEntry = {
  [S in Shape]: { label: string; shape: S; data: Shapes[S]; maxStep?: number };
}[Shape];

/** One value per day from `start` (year, month, day), in local time. */
const daily = (
  [year, month, day]: [number, number, number],
  values: number[],
): DatedValue[] =>
  values.map((value, i) => ({
    date: new Date(year, month - 1, day + i),
    value,
  }));

/** D3's modules and the D3 modules each one imports. */
const d3Modules = {
  array: [],
  axis: [],
  brush: ["dispatch", "drag", "interpolate", "selection", "transition"],
  color: [],
  dispatch: [],
  drag: ["dispatch", "selection"],
  ease: [],
  force: ["dispatch", "quadtree", "timer"],
  format: [],
  hierarchy: [],
  interpolate: ["color"],
  path: [],
  quadtree: [],
  scale: ["array", "format", "interpolate", "time", "time-format"],
  selection: [],
  shape: ["path"],
  time: ["array"],
  "time-format": ["time"],
  timer: [],
  transition: [
    "color",
    "dispatch",
    "ease",
    "interpolate",
    "selection",
    "timer",
  ],
  zoom: ["dispatch", "drag", "interpolate", "selection", "transition"],
};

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
  letters: {
    label: "Letter frequency (%)",
    shape: "labelled",
    maxStep: 1,
    data: Object.entries({
      A: 8.167,
      B: 1.492,
      C: 2.782,
      D: 4.253,
      E: 12.702,
      F: 2.288,
      G: 2.015,
      H: 6.094,
      I: 6.966,
      J: 0.153,
      K: 0.772,
      L: 4.025,
      M: 2.406,
      N: 6.749,
      O: 7.507,
      P: 1.929,
      Q: 0.095,
      R: 5.987,
      S: 6.327,
      T: 9.056,
      U: 2.758,
      V: 0.978,
      W: 2.36,
      X: 0.15,
      Y: 1.974,
      Z: 0.074,
    }).map(([label, value]) => ({ label, value })),
  },
  quality: {
    label: "Quality level",
    shape: "dated",
    maxStep: 0.3,
    data: daily(
      [2017, 4, 18],
      [2.8, 2.9, 2.7, 4.3, 4.6, 5, 5.2, 5.1, 4.8, 4.9, 5.1, 5.3, 5.6, 6.2],
    ),
  },
  d3: {
    label: "D3 modules",
    shape: "graph",
    data: {
      nodes: Object.keys(d3Modules).map((id) => ({ id })),
      links: Object.entries(d3Modules).flatMap(([source, imports]) =>
        imports.map((target) => ({ source, target })),
      ),
    },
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
  pie: { margin: 20, duration: 750 },
  timeSeries: { margin: 30, duration: 750, symbol: "circle" },
  force: { margin: 20, duration: 750 },
};

/** Text the app builds from data, kept here so a locale can replace it. */
export const messages = {
  /**
   * The chart's accessible name, such as "Histogram of 14 values" or
   * "Force graph of 21 nodes and 26 links".
   */
  chartName: (chart: string, { shape, data }: ShapedData) =>
    shape === "graph"
      ? `${chart} of ${data.nodes.length} nodes and ${data.links.length} links`
      : `${chart} of ${data.length} values`,
};

/** Who made the site and where its code lives, shown in the footer. */
export const site = {
  author: { name: "Goatstone", url: "https://goatstone.com" },
  year: 2026,
  repo: {
    label: "Source on GitHub",
    url: "https://github.com/goatstone/d3-strategy",
  },
};

/** How the demo animation changes the data. */
export const animation = {
  /** Time between updates, in milliseconds. */
  intervalMs: 3000,
  /**
   * Each update moves every value by a random step up to this size, up or
   * down, in whole units of the step's size (a data set's `maxStep` replaces it).
   */
  maxStep: 5,
};
