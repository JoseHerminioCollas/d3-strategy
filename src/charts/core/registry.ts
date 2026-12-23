// The charts every strategy can show, with a label for the UI and the data
// shape each one draws (shapes.ts). The options each chart is drawn with
// live in src/presets.ts.
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import areaChart from "../dated/areaChart";
import barChart from "../labelled/barChart";
import beeswarm from "../numbers/beeswarm";
import bumpChart from "../series/bumpChart";
import boxPlot from "../numbers/boxPlot";
import calendarHeatmap from "../dated/calendarHeatmap";
import chordDiagram from "../matrix/chordDiagram";
import choropleth from "../geo/choropleth";
import contourDensity from "../points/contourDensity";
import densityChart from "../numbers/densityChart";
import forceGraph from "../graph/forceGraph";
import globe from "../geo/globe";
import groupedBar from "../series/groupedBar";
import heatmap from "../matrix/heatmap";
import hierarchyMap from "../hierarchy/hierarchyMap";
import adjacencyMatrix from "../graph/adjacencyMatrix";
import arcDiagram from "../graph/arcDiagram";
import circlePacking from "../hierarchy/circlePacking";
import hexbin from "../points/hexbin";
import histogram from "../numbers/histogram";
import icicle from "../hierarchy/icicle";
import multiLine from "../series/multiLine";
import parallelCoordinates from "../records/parallelCoordinates";
import pieChart from "../labelled/pieChart";
import radar from "../records/radar";
import radialBar from "../labelled/radialBar";
import radialTree from "../hierarchy/radialTree";
import ridgeline from "../series/ridgeline";
import sankey from "../flows/sankey";
import scatterPlot from "../points/scatterPlot";
import type { Shape, Shapes } from "./shapes";
import stackedArea from "../series/stackedArea";
import stackedBar from "../series/stackedBar";
import sunburst from "../hierarchy/sunburst";
import tidyTree from "../hierarchy/tidyTree";
import timeSeries from "../dated/timeSeries";
import treemap from "../hierarchy/treemap";
import voronoi from "../points/voronoi";

/**
 * A chart entry: its factory must draw data of the entry's shape. The
 * function keeps each chart's own options type, which presets.ts needs.
 * `still` leaves out the demo animation for a chart whose moving values
 * are hard to follow, though its shape can move.
 */
const entry = <S extends Shape, O extends ChartOptions>(e: {
  label: string;
  shape: S;
  factory: ChartFactory<Shapes[S], O>;
  still?: boolean;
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
  hexbin: entry({ label: "Hexbin", shape: "points", factory: hexbin }),
  heatmap: entry({ label: "Heatmap", shape: "matrix", factory: heatmap }),
  chord: entry({
    label: "Chord diagram",
    shape: "matrix",
    factory: chordDiagram,
  }),
  parallelCoordinates: entry({
    label: "Parallel coordinates",
    shape: "records",
    factory: parallelCoordinates,
  }),
  radar: entry({ label: "Radar", shape: "records", factory: radar }),
  // Shades changing all over the map at once are hard to follow; a way to
  // show change on a map is planned in #32.
  choropleth: entry({
    label: "Choropleth",
    shape: "geo",
    factory: choropleth,
    still: true,
  }),
  // Half the world is hidden, so values moving show little; spinning the
  // globe is planned in #32.
  globe: entry({ label: "Globe", shape: "geo", factory: globe, still: true }),
  sankey: entry({ label: "Sankey", shape: "flows", factory: sankey }),
};

export type ChartType = keyof typeof charts;

/** The complete options a chart type is drawn with. */
export type OptionsOf<K extends ChartType> = Omit<
  Parameters<(typeof charts)[K]["factory"]>[0],
  keyof ChartSize
>;
