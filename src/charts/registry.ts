// The charts every strategy can show, with a label for the UI and the data
// shape each one draws (shapes.ts).
import type { ChartFactory } from "./contract";
import barChart from "./barChart";
import histogram from "./histogram";
import lineChart from "./lineChart";
import type { Shape, Shapes } from "./shapes";

/** A chart entry: its factory must draw data of the entry's shape. */
type ChartEntry = {
  [S in Shape]: { label: string; shape: S; factory: ChartFactory<Shapes[S]> };
}[Shape];

export const charts = {
  histogram: { label: "Histogram", shape: "numbers", factory: histogram },
  line: { label: "Line", shape: "numbers", factory: lineChart },
  bar: { label: "Bar", shape: "labelled", factory: barChart },
} satisfies Record<string, ChartEntry>;

export type ChartType = keyof typeof charts;
