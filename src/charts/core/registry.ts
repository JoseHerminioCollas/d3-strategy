// The charts every strategy can show, with a label for the UI and the data
// shape each one draws (shapes.ts). The options each chart is drawn with
// live in src/presets.ts.
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import { type D3Name, dataToViz, type ReadMore, wikipedia } from "./docs";
import areaChart from "../dated/areaChart";
import barChart from "../labelled/barChart";
import beeswarm from "../numbers/beeswarm";
import bumpChart from "../series/bumpChart";
import boxPlot from "../numbers/boxPlot";
import candlestick from "../candles/candlestick";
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
import table from "../records/table";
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
  /** How to read the chart, for the page to show under it. */
  about: string;
  /** The D3 functions that do most of the work, to link to (docs.ts). */
  uses: D3Name[];
  /** A page that explains this type of chart, where there is a good one. */
  readMore?: ReadMore;
  factory: ChartFactory<Shapes[S], O>;
  still?: boolean;
}) => e;

export const charts = {
  histogram: entry({
    label: "Histogram",
    about:
      "Counts how many values fall in each range. A taller bar means more values in that range.",
    uses: ["bin", "scaleLinear", "axisBottom"],
    readMore: dataToViz("Histogram", "graph/histogram"),
    shape: "numbers",
    factory: histogram,
  }),
  boxPlot: entry({
    label: "Box plot",
    about:
      "The box holds the middle half of the values, with a line at the median. The whiskers reach the furthest values that are not outliers, and each outlier has a dot.",
    uses: ["quantileSorted", "scaleLinear", "axisLeft"],
    readMore: dataToViz("Boxplot", "caveat/boxplot"),
    shape: "numbers",
    factory: boxPlot,
  }),
  density: entry({
    label: "Density",
    about:
      "The Density chart shows which values are common and which are rare, using one smooth curve. It works like a histogram without the bars. The higher the curve, the more values are near. Each short line under it is one value.",
    uses: ["area", "curveBasis", "deviation"],
    readMore: dataToViz("Density", "graph/density"),
    shape: "numbers",
    factory: densityChart,
  }),
  beeswarm: entry({
    label: "Beeswarm",
    about:
      "Each dot is one value, placed along the scale and moved aside so that none overlap. Wide places have many values.",
    uses: ["scaleLinear", "axisBottom"],
    shape: "numbers",
    factory: beeswarm,
  }),
  bar: entry({
    label: "Bar",
    about: "Each bar's height is its value, so values are easy to compare.",
    uses: ["scaleBand", "scaleLinear", "axisLeft"],
    readMore: dataToViz("Barplot", "graph/barplot"),
    shape: "labelled",
    factory: barChart,
  }),
  pie: entry({
    label: "Pie",
    about:
      "Each slice's angle is its share of the whole. Slices too thin for a name are in the key.",
    uses: ["pie", "arc"],
    readMore: dataToViz("Pie chart", "caveat/pie"),
    shape: "labelled",
    factory: pieChart,
  }),
  // The same chart as the pie, drawn with a hole (presets.ts).
  donut: entry({
    label: "Donut",
    about:
      "A pie with a hole: each slice's angle is its share of the whole. Slices too thin for a name are in the key.",
    uses: ["pie", "arc"],
    readMore: dataToViz("Donut plot", "graph/donut"),
    shape: "labelled",
    factory: pieChart,
  }),
  radialBar: entry({
    label: "Radial bar",
    about:
      "Bars set round a circle, longer for larger values. The rings mark the scale.",
    uses: ["scaleRadial", "scaleBand", "arc"],
    readMore: dataToViz("Circular barplot", "graph/circularbarplot"),
    shape: "labelled",
    factory: radialBar,
  }),
  timeSeries: entry({
    label: "Time series",
    about: "Values over time, one after another, joined by a line.",
    uses: ["line", "symbol", "scaleTime"],
    readMore: dataToViz("Line chart", "graph/line"),
    shape: "dated",
    factory: timeSeries,
  }),
  // The same chart as the time series, drawn with no symbols (presets.ts).
  line: entry({
    label: "Line",
    about:
      "Values over time as a line: it climbs as they rise and falls as they drop.",
    uses: ["line", "scaleTime", "scaleLinear"],
    readMore: dataToViz("Line chart", "graph/line"),
    shape: "dated",
    factory: timeSeries,
  }),
  area: entry({
    label: "Area",
    about:
      "Values over time, with the space down to zero filled in, to show how large they are.",
    uses: ["area", "scaleTime", "scaleLinear"],
    readMore: dataToViz("Area chart", "graph/area"),
    shape: "dated",
    factory: areaChart,
  }),
  calendar: entry({
    label: "Calendar heatmap",
    about:
      "A square for each day, in columns of weeks. The darker the square, the larger the day's value.",
    uses: ["timeDay", "timeWeek", "scaleQuantize"],
    readMore: dataToViz("Heatmap", "graph/heatmap"),
    shape: "dated",
    factory: calendarHeatmap,
  }),
  candlestick: entry({
    label: "Candlestick",
    about:
      "Each candle is one period. Its body runs from the opening to the closing price: hollow when the price rose, filled when it fell. The thin line reaches the highest and the lowest price. The wider the candle, the more was traded.",
    uses: ["scaleTime", "scaleLinear", "axisBottom"],
    readMore: wikipedia("Candlestick chart"),
    shape: "candles",
    factory: candlestick,
  }),
  force: entry({
    label: "Force graph",
    about:
      "Dots joined by the links between them. Linked dots pull together and all dots push apart, until they settle.",
    uses: ["forceSimulation", "forceLink", "forceManyBody", "forceCollide"],
    readMore: dataToViz("Network diagram", "graph/network"),
    shape: "graph",
    factory: forceGraph,
  }),
  arcDiagram: entry({
    label: "Arc diagram",
    about:
      "The nodes stand in a row, and an arc joins each two that are linked.",
    uses: ["scalePoint", "rollup"],
    readMore: dataToViz("Arc diagram", "graph/arc"),
    shape: "graph",
    factory: arcDiagram,
  }),
  adjacencyMatrix: entry({
    label: "Adjacency matrix",
    about:
      "A row and a column for each node. A filled square means the row's node links to the column's.",
    uses: ["scaleBand", "group"],
    readMore: wikipedia("Adjacency matrix"),
    shape: "graph",
    factory: adjacencyMatrix,
  }),
  hierarchy: entry({
    label: "Hierarchy map",
    about:
      "The groups in a tree and what is in each, joined to the name of the whole.",
    uses: ["hierarchy", "tree", "linkHorizontal"],
    readMore: wikipedia("Tree structure"),
    shape: "hierarchy",
    factory: hierarchyMap,
  }),
  tidyTree: entry({
    label: "Tidy tree",
    about:
      "A tree from its root at the left to its ends at the right. Each level has a column of its own.",
    uses: ["tree", "hierarchy", "linkHorizontal"],
    readMore: wikipedia("Tree structure"),
    shape: "hierarchy",
    factory: tidyTree,
  }),
  // The same chart as the tidy tree, with every leaf in the last column.
  dendrogram: entry({
    label: "Dendrogram",
    about:
      "A tree from its root at the left, with every end in the last column.",
    uses: ["cluster", "hierarchy", "linkHorizontal"],
    readMore: dataToViz("Dendrogram", "graph/dendrogram"),
    shape: "hierarchy",
    factory: tidyTree,
  }),
  radialTree: entry({
    label: "Radial tree",
    about:
      "A tree that grows outward from its root in the middle, with its ends round a circle.",
    uses: ["cluster", "hierarchy", "linkRadial"],
    readMore: wikipedia("Radial tree"),
    shape: "hierarchy",
    factory: radialTree,
  }),
  treemap: entry({
    label: "Treemap",
    about:
      "Boxes inside boxes: each box is a part of the one round it, and its area is how much it holds.",
    uses: ["treemap", "hierarchy"],
    readMore: dataToViz("Treemap", "graph/treemap"),
    shape: "hierarchy",
    factory: treemap,
  }),
  circlePacking: entry({
    label: "Circle packing",
    about: "Circles inside circles: each circle is a part of the one round it.",
    uses: ["packSiblings", "packEnclose", "hierarchy"],
    readMore: dataToViz("Circular packing", "graph/circularpacking"),
    shape: "hierarchy",
    factory: circlePacking,
  }),
  sunburst: entry({
    label: "Sunburst",
    about:
      "A tree as rings, from the root in the middle outward. Each segment is a part of the one inside it.",
    uses: ["partition", "arc", "hierarchy"],
    readMore: dataToViz("Sunburst", "graph/sunburst"),
    shape: "hierarchy",
    factory: sunburst,
  }),
  icicle: entry({
    label: "Icicle",
    about:
      "A tree as columns of boxes, from the root at the left. Each box is a part of the one to its left.",
    uses: ["partition", "hierarchy"],
    shape: "hierarchy",
    factory: icicle,
  }),
  multiLine: entry({
    label: "Multi-line",
    about:
      "A line for each series over the same dates or steps, to compare how they change.",
    uses: ["line", "scaleLinear", "axisLeft"],
    readMore: dataToViz("Line chart", "graph/line"),
    shape: "series",
    factory: multiLine,
  }),
  groupedBar: entry({
    label: "Grouped bar",
    about:
      "For each date or step, a bar for each series side by side, to compare them with each other.",
    uses: ["scaleBand", "scaleLinear", "axisLeft"],
    readMore: dataToViz("Barplot", "graph/barplot"),
    shape: "series",
    factory: groupedBar,
  }),
  stackedBar: entry({
    label: "Stacked bar",
    about:
      "For each date or step, the series on top of each other. The whole bar is their total.",
    uses: ["stack", "scaleBand", "scaleLinear"],
    readMore: dataToViz("Barplot", "graph/barplot"),
    shape: "series",
    factory: stackedBar,
  }),
  stackedArea: entry({
    label: "Stacked area",
    about:
      "The series on top of each other over time. The top edge is their total.",
    uses: ["stack", "area", "curveMonotoneX"],
    readMore: dataToViz("Stacked area graph", "graph/stackedarea"),
    shape: "series",
    factory: stackedArea,
  }),
  // The same chart as the stacked area, flowing about a moving middle
  // (presets.ts).
  streamgraph: entry({
    label: "Streamgraph",
    about:
      "The series on top of each other over time, flowing about the middle. The width of a band is its value.",
    uses: ["stack", "stackOffsetWiggle", "stackOrderInsideOut", "area"],
    readMore: dataToViz("Streamgraph", "graph/streamgraph"),
    shape: "series",
    factory: stackedArea,
  }),
  ridgeline: entry({
    label: "Ridgeline",
    about:
      "An area for each series, one above the other on the same scale, to compare their shapes.",
    uses: ["area", "curveMonotoneX", "scaleBand"],
    readMore: dataToViz("Ridgeline plot", "graph/ridgeline"),
    shape: "series",
    factory: ridgeline,
  }),
  bump: entry({
    label: "Bump chart",
    about:
      "The place of each series in the order, first at the top. Lines cross where one overtakes another.",
    uses: ["line", "curveBumpX", "scalePoint"],
    shape: "series",
    factory: bumpChart,
  }),
  scatter: entry({
    label: "Scatter plot",
    about:
      "Each dot is placed by two values, one along each scale, to show whether they go together.",
    uses: ["scaleLinear", "scaleLog", "axisBottom", "axisLeft"],
    readMore: dataToViz("Scatter plot", "graph/scatter"),
    shape: "points",
    factory: scatterPlot,
  }),
  // The same chart as the scatter plot, each point's area its size
  // (presets.ts).
  bubble: entry({
    label: "Bubble chart",
    about:
      "Each bubble is placed by two values, one along each scale, and its area is a third.",
    uses: ["scaleSqrt", "scaleLinear", "scaleLog"],
    readMore: dataToViz("Bubble plot", "graph/bubble"),
    shape: "points",
    factory: scatterPlot,
  }),
  voronoi: entry({
    label: "Voronoi",
    about:
      "Each dot has the area that is nearer to it than to any other dot. The faint lines join neighbors.",
    uses: ["Delaunay.from", "delaunay.voronoi", "scaleLinear"],
    readMore: wikipedia("Voronoi diagram"),
    shape: "points",
    factory: voronoi,
  }),
  contour: entry({
    label: "Contour density",
    about:
      "Like the height lines on a map: the darker the area, the more dots are near.",
    uses: ["contourDensity", "geoPath"],
    readMore: dataToViz("2D density plot", "graph/density2d"),
    shape: "points",
    factory: contourDensity,
  }),
  hexbin: entry({
    label: "Hexbin",
    about:
      "The plot is split into hexagons. The darker a hexagon, the more points are in it.",
    uses: ["hexbin", "scaleQuantize"],
    readMore: dataToViz("2D density plot", "graph/density2d"),
    shape: "points",
    factory: hexbin,
  }),
  heatmap: entry({
    label: "Heatmap",
    about:
      "A square for each row and column. The darker it is, the larger the value where they meet.",
    uses: ["scaleBand", "scaleQuantize"],
    readMore: dataToViz("Heatmap", "graph/heatmap"),
    shape: "matrix",
    factory: heatmap,
  }),
  chord: entry({
    label: "Chord diagram",
    about:
      "Each name has an arc round the circle, and a ribbon joins two names by how much moves between them.",
    uses: ["chord", "ribbon", "arc"],
    readMore: dataToViz("Chord diagram", "graph/chord"),
    shape: "matrix",
    factory: chordDiagram,
  }),
  parallelCoordinates: entry({
    label: "Parallel coordinates",
    about:
      "An upright scale for each measure, and a line for each item through its values on them.",
    uses: ["scalePoint", "scaleLinear", "line", "axisLeft"],
    readMore: dataToViz("Parallel coordinates plot", "graph/parallel"),
    shape: "records",
    factory: parallelCoordinates,
  }),
  radar: entry({
    label: "Radar",
    about:
      "A spoke for each measure, and a shape for each item: the further out it reaches, the larger its value.",
    uses: ["line", "curveLinearClosed", "scaleLinear"],
    readMore: dataToViz("Radar chart", "caveat/spider"),
    shape: "records",
    factory: radar,
  }),
  table: entry({
    label: "Table",
    about:
      "A row for each item, a column for each measure. Select a heading to sort by it, and again to turn the order round. A change is green when it is up and red when it is down.",
    uses: ["scaleLinear", "interpolateNumber"],
    readMore: wikipedia("Table (information)"),
    shape: "records",
    factory: table,
  }),
  // Shades changing all over the map at once are hard to follow; a way to
  // show change on a map is planned in #32.
  choropleth: entry({
    label: "Choropleth",
    about:
      "Each country is shaded by its value: the darker, the larger. Gray countries have no figure.",
    uses: ["geoNaturalEarth1", "geoPath", "scaleQuantize"],
    readMore: dataToViz("Choropleth map", "graph/choropleth"),
    shape: "geo",
    factory: choropleth,
    still: true,
  }),
  // Half the world is hidden, so values moving show little; spinning the
  // globe is planned in #32.
  globe: entry({
    label: "Globe",
    about:
      "The world seen from space, each country shaded by its value: the darker, the larger. Gray countries have no figure.",
    uses: ["geoOrthographic", "geoPath", "geoGraticule10", "scaleQuantize"],
    readMore: wikipedia("Orthographic map projection"),
    shape: "geo",
    factory: globe,
    still: true,
  }),
  sankey: entry({
    label: "Sankey",
    about:
      "Bands from where amounts start, at the left, to where they end, at the right. The thicker a band, the larger the amount.",
    uses: ["sankey", "sankeyLinkHorizontal"],
    readMore: dataToViz("Sankey diagram", "graph/sankey"),
    shape: "flows",
    factory: sankey,
  }),
};

export type ChartType = keyof typeof charts;

/** The complete options a chart type is drawn with. */
export type OptionsOf<K extends ChartType> = Omit<
  Parameters<(typeof charts)[K]["factory"]>[0],
  keyof ChartSize
>;
