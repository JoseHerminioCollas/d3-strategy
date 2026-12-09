// The charts every strategy can show, with a label for the UI.
import type { ChartFactory } from "./contract";
import histogram from "./histogram";
import lineChart from "./lineChart";

export const charts = {
  histogram: { label: "Histogram", factory: histogram },
  line: { label: "Line", factory: lineChart },
} satisfies Record<string, { label: string; factory: ChartFactory<number[]> }>;

export type ChartType = keyof typeof charts;
