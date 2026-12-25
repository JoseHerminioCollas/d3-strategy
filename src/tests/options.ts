// src/tests/options.ts
// Complete chart options for tests. Charts hold no defaults (CONTRACT.md
// rule 4), so tests pass every option, as the app does from presets.ts.
// duration: 0 keeps every change synchronous (rule 12).
import type { ChartOptions } from "@charts/core/contract";
import type { OptionsOf } from "@charts/core/registry";

export const testOptions: ChartOptions = {
  margin: 30,
  duration: 0,
  label: "Test chart",
};

export const histogramOptions: OptionsOf<"histogram"> = {
  ...testOptions,
  thresholds: 5,
  yLabel: "Count",
  valueNames: ["value", "values"],
};

export const timeSeriesOptions: OptionsOf<"timeSeries"> = {
  ...testOptions,
  symbol: "circle",
};

export const stackedAreaOptions: OptionsOf<"stackedArea"> = {
  ...testOptions,
  offset: "none",
};

export const pieOptions: OptionsOf<"pie"> = {
  ...testOptions,
  hole: 0,
};

export const radialBarOptions: OptionsOf<"radialBar"> = {
  ...testOptions,
  hole: 0.25,
};

export const hierarchyMapOptions: OptionsOf<"hierarchy"> = {
  ...testOptions,
  fontSize: 10,
  wrapWidth: 7,
  measure: (text, fontSize) => text.length * fontSize * 0.5,
  fitHeight: true,
  paddingY: 10,
};

export const tidyTreeOptions: OptionsOf<"tidyTree"> = {
  ...testOptions,
  layout: "tree",
};

export const adjacencyMatrixOptions: OptionsOf<"adjacencyMatrix"> = {
  ...testOptions,
};

export const scatterOptions: OptionsOf<"scatter"> = {
  ...testOptions,
  sized: false,
  xScale: "linear",
};

export const voronoiOptions: OptionsOf<"voronoi"> = {
  ...testOptions,
  xScale: "linear",
};

export const contourOptions: OptionsOf<"contour"> = {
  ...testOptions,
  bandwidth: 18,
  xScale: "linear",
  levelWords: ["Sparser", "Denser"],
};

export const heatmapOptions: OptionsOf<"heatmap"> = {
  ...testOptions,
};

export const globeOptions: OptionsOf<"globe"> = {
  ...testOptions,
  center: [15, 15],
};

export const hexbinOptions: OptionsOf<"hexbin"> = {
  ...testOptions,
  radius: 12,
  xScale: "linear",
};

export const candlestickOptions: OptionsOf<"candlestick"> = {
  ...testOptions,
  widthBy: "volume",
  words: {
    rising: "Rose",
    falling: "Fell",
    open: "Open",
    high: "High",
    low: "Low",
    close: "Close",
    volume: "Volume",
    trades: "Trades",
  },
};

export const tableOptions: OptionsOf<"table"> = {
  ...testOptions,
  sortBy: 0,
  nameHeading: "Name",
  bars: true,
};
