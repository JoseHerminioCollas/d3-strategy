// The charts every strategy can show, with a label for the UI and the data
// shape each one draws (shapes.ts). The options each chart is drawn with
// live in src/presets.ts.
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import areaChart from "./areaChart";
import barChart from "./barChart";
import beeswarm from "./beeswarm";
import bumpChart from "./bumpChart";
import boxPlot from "./boxPlot";
import calendarHeatmap from "./calendarHeatmap";
import chordDiagram from "./chordDiagram";
import contourDensity from "./contourDensity";
import densityChart from "./densityChart";
import forceGraph from "./forceGraph";
import groupedBar from "./groupedBar";
import heatmap from "./heatmap";
import hierarchyMap from "./hierarchyMap";
import adjacencyMatrix from "./adjacencyMatrix";
import arcDiagram from "./arcDiagram";
import circlePacking from "./circlePacking";
import histogram from "./histogram";
import icicle from "./icicle";
import multiLine from "./multiLine";
import pieChart from "./pieChart";
import radialBar from "./radialBar";
import radialTree from "./radialTree";
import ridgeline from "./ridgeline";
import scatterPlot from "./scatterPlot";
import type { Shape, Shapes } from "./shapes";
import stackedArea from "./stackedArea";
import stackedBar from "./stackedBar";
import sunburst from "./sunburst";
import tidyTree from "./tidyTree";
import timeSeries from "./timeSeries";
import treemap from "./treemap";
import voronoi from "./voronoi";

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
  boxPlot: entry({ label: "Box plot", shape: "numbers", factory: boxPlot }),
  density: entry({ label: "Density", shape: "numbers", factory: densityChart }),
  beeswarm: entry({ label: "Beeswarm", shape: "numbers", factory: beeswarm }),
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
  // The same chart as the time series, drawn with no symbols (presets.ts).
  line: entry({ label: "Line", shape: "dated", factory: timeSeries }),
  area: entry({ label: "Area", shape: "dated", factory: areaChart }),
  calendar: entry({
    label: "Calendar heatmap",
    shape: "dated",
    factory: calendarHeatmap,
  }),
  force: entry({ label: "Force graph", shape: "graph", factory: forceGraph }),
  arcDiagram: entry({
    label: "Arc diagram",
    shape: "graph",
    factory: arcDiagram,
  }),
  adjacencyMatrix: entry({
    label: "Adjacency matrix",
    shape: "graph",
    factory: adjacencyMatrix,
  }),
  hierarchy: entry({
    label: "Hierarchy map",
    shape: "hierarchy",
    factory: hierarchyMap,
  }),
  tidyTree: entry({
    label: "Tidy tree",
    shape: "hierarchy",
    factory: tidyTree,
  }),
  // The same chart as the tidy tree, with every leaf in the last column.
  dendrogram: entry({
    label: "Dendrogram",
    shape: "hierarchy",
    factory: tidyTree,
  }),
  radialTree: entry({
    label: "Radial tree",
    shape: "hierarchy",
    factory: radialTree,
  }),
  treemap: entry({ label: "Treemap", shape: "hierarchy", factory: treemap }),
  circlePacking: entry({
    label: "Circle packing",
    shape: "hierarchy",
    factory: circlePacking,
  }),
  sunburst: entry({ label: "Sunburst", shape: "hierarchy", factory: sunburst }),
  icicle: entry({ label: "Icicle", shape: "hierarchy", factory: icicle }),
  multiLine: entry({
    label: "Multi-line",
    shape: "series",
    factory: multiLine,
  }),
  groupedBar: entry({
    label: "Grouped bar",
    shape: "series",
    factory: groupedBar,
  }),
  stackedBar: entry({
    label: "Stacked bar",
    shape: "series",
    factory: stackedBar,
  }),
  stackedArea: entry({
    label: "Stacked area",
    shape: "series",
    factory: stackedArea,
  }),
  // The same chart as the stacked area, flowing about a moving middle
  // (presets.ts).
  streamgraph: entry({
    label: "Streamgraph",
    shape: "series",
    factory: stackedArea,
  }),
  ridgeline: entry({ label: "Ridgeline", shape: "series", factory: ridgeline }),
  bump: entry({ label: "Bump chart", shape: "series", factory: bumpChart }),
  scatter: entry({
    label: "Scatter plot",
    shape: "points",
    factory: scatterPlot,
  }),
  // The same chart as the scatter plot, each point's area its size
  // (presets.ts).
  bubble: entry({
    label: "Bubble chart",
    shape: "points",
    factory: scatterPlot,
  }),
  voronoi: entry({ label: "Voronoi", shape: "points", factory: voronoi }),
  contour: entry({
    label: "Contour density",
    shape: "points",
    factory: contourDensity,
  }),
  heatmap: entry({ label: "Heatmap", shape: "matrix", factory: heatmap }),
  chord: entry({
    label: "Chord diagram",
    shape: "matrix",
    factory: chordDiagram,
  }),
};

export type ChartType = keyof typeof charts;

/** The complete options a chart type is drawn with. */
export type OptionsOf<K extends ChartType> = Omit<
  Parameters<(typeof charts)[K]["factory"]>[0],
  keyof ChartSize
>;
