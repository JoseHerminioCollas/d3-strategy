// The charts every strategy can show, with a label for the UI and the data
// shape each one draws (shapes.ts). The options each chart is drawn with
// live in src/presets.ts.
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import barChart from "./barChart";
import forceGraph from "./forceGraph";
import hierarchyMap from "./hierarchyMap";
import histogram from "./histogram";
import lineChart from "./lineChart";
import pieChart from "./pieChart";
import radialBar from "./radialBar";
import type { Shape, Shapes } from "./shapes";
import timeSeries from "./timeSeries";

/**
 * A chart entry: its factory must draw data of the entry's shape. The
 * function keeps each chart's own options type, which presets.ts needs.
 */
const entry = <S extends Shape, O extends ChartOptions>(e: {
  label: string;
  shape: S;
  factory: ChartFactory<Shapes[S], O>;
}) => e;

export const charts = {
  histogram: entry({
    label: "Histogram",
    shape: "numbers",
    factory: histogram,
  }),
  line: entry({ label: "Line", shape: "numbers", factory: lineChart }),
  bar: entry({ label: "Bar", shape: "labelled", factory: barChart }),
  pie: entry({ label: "Pie", shape: "labelled", factory: pieChart }),
  // The same chart as the pie, drawn with a hole (presets.ts).
  donut: entry({ label: "Donut", shape: "labelled", factory: pieChart }),
  radialBar: entry({
    label: "Radial bar",
    shape: "labelled",
    factory: radialBar,
  }),
  timeSeries: entry({
    label: "Time series",
    shape: "dated",
    factory: timeSeries,
  }),
  force: entry({ label: "Force graph", shape: "graph", factory: forceGraph }),
  hierarchy: entry({
    label: "Hierarchy map",
    shape: "hierarchy",
    factory: hierarchyMap,
  }),
};

export type ChartType = keyof typeof charts;

/** The complete options a chart type is drawn with. */
export type OptionsOf<K extends ChartType> = Omit<
  Parameters<(typeof charts)[K]["factory"]>[0],
  keyof ChartSize
>;
