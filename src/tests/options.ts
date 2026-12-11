// src/tests/options.ts
// Complete chart options for tests. Charts hold no defaults (CONTRACT.md
// rule 4), so tests pass every option, as the app does from presets.ts.
// duration: 0 keeps every change synchronous (rule 12).
import type { ChartOptions } from "@charts/contract";
import type { OptionsOf } from "@charts/registry";

export const testOptions: ChartOptions = {
  margin: 30,
  duration: 0,
  label: "Test chart",
};

export const histogramOptions: OptionsOf<"histogram"> = {
  ...testOptions,
  thresholds: 5,
};

export const timeSeriesOptions: OptionsOf<"timeSeries"> = {
  ...testOptions,
  symbol: "circle",
};
