// The data sets and chart sizes the demo can show. Like the chart registry
// (src/charts/core/registry.ts), each entry has a label for the UI. Each data set
// is tagged with its shape (src/charts/core/shapes.ts), and is offered only to
// charts that draw that shape. The data itself, with its sources, is in
// src/data/, a file per subject.
import type { ChartSize } from "@charts/core/contract";
import { nameSize } from "@charts/core/labelParts";
import type { ChartType, OptionsOf } from "@charts/core/registry";
import type { Shape, ShapedData, Shapes, TreeNode } from "@charts/core/shapes";
import type { PointsOptions } from "@charts/points/pointsParts";
import {
  bitcoinMonths,
  bitcoinPrices,
  bitcoinReturns,
  bitcoinTransactions,
  bitcoinVolumeReturns,
  bitcoinBlocks,
  bitcoinWeekdays,
  bitcoinWeeks,
} from "./data/bitcoin";
import {
  coinCorrelations,
  coinCorrelations2025,
  coinLinks,
  coinPoints,
  coinRecords,
  coinRecords2025,
  coinsByMonth,
  coinVolatility,
  volumeByQuarter,
  largeCoins,
} from "./data/coins";
import {
  countryPoints,
  countryRecords,
  lifeExpectancy,
} from "./data/countries";
import { d3Graph, d3Tree } from "./data/d3Modules";
import { internetUse, urbanShare } from "./data/countryShares";
import { chainProjects, ecosystemTree } from "./data/ecosystems";
import { ethereumTransactions, etherReturns } from "./data/ether";
import { letterFrequency } from "./data/letters";
import {
  clusters,
  fruitFlows,
  fruitQuarters,
  phoneRecords,
  phoneSwitches,
  sharePrices,
  steps,
  temperatures,
  testScores,
  visitorsPerDay,
} from "./data/samples";
import {
  stablecoins,
  stablecoins2022,
  stablecoins2024,
  stablecoinSupply,
} from "./data/stablecoins";
import type { Source, SourceKey } from "./data/sources";
import { treeOfLife } from "./data/treeOfLife";

/**
 * Chart options a data set of each shape may set, because they suit the
 * data rather than the chart, such as a log scale for incomes. A chart of
 * that shape without the option, such as `thresholds` on a box plot,
 * ignores it.
 */
type DatasetOptions = {
  numbers: Partial<
    Pick<OptionsOf<"histogram">, "thresholds" | "yLabel" | "valueNames">
  >;
  points: Partial<PointsOptions>;
};

/**
 * A data set entry: its data must match the entry's shape, and `source`
 * says where it comes from, for the About page. `unit` is its
 * values' unit, for charts to write; maps, flows and records have theirs in
 * the data, and points in `options`. `options`
 * replace the chart's own (`chartOptions`) when this data set is drawn.
 * `notFor` lists the charts of its shape that don't suit it, and `notes`
 * explain how to read it on a chart, under the title.
 *
 * The demo animation changes values at random, so real figures never have it
 * (`chartAnimates` in matching.ts). Made-up data always does. Approximate
 * figures that describe nothing in particular can ask for it with
 * `mayChange`. `maxStep` replaces `animation.maxStep` for values that need a
 * smaller or larger step.
 */
type DatasetEntry = {
  [S in Shape]: {
    label: string;
    shape: S;
    data: Shapes[S];
    unit?: string;
    notFor?: ChartType[];
    notes?: Partial<Record<ChartType, string>>;
    options?: S extends keyof DatasetOptions ? DatasetOptions[S] : never;
  };
}[Shape] &
  (
    | { source: "madeUp"; maxStep?: number }
    | { source: "approximate"; mayChange: true; maxStep?: number }
    | {
        source: Exclude<SourceKey, "madeUp">;
        mayChange?: never;
        maxStep?: never;
      }
  );

/** The number of nodes in a tree, its root included. */
const countNodes = (node: TreeNode): number =>
  1 + (node.children ?? []).reduce((sum, child) => sum + countNodes(child), 0);

export const datasets = {
  bitcoinReturns: {
    label: "Bitcoin daily returns",
    shape: "numbers",
    source: "coinMetrics",
    unit: "%",
    data: bitcoinReturns,
    // Most days move by less than 5%, so narrow bins show the shape.
    options: { thresholds: 15, yLabel: "Days", valueNames: ["day", "days"] },
  },
  etherReturns: {
    label: "Ether daily returns",
    shape: "numbers",
    source: "coinMetrics",
    unit: "%",
    data: etherReturns,
    options: { thresholds: 15, yLabel: "Days", valueNames: ["day", "days"] },
  },
  bitcoinBlocks: {
    label: "Bitcoin blocks per day",
    shape: "numbers",
    source: "coinMetrics",
    unit: "blocks a day",
    data: bitcoinBlocks,
    options: { thresholds: 15, yLabel: "Days", valueNames: ["day", "days"] },
  },
  largeCoins: {
    label: "Ten large coins by Market Capitalization",
    shape: "labelled",
    source: "coinMetrics",
    unit: "billion US$",
    data: largeCoins,
  },
  bitcoinWeekdays: {
    label: "Bitcoin trading volume by day of the week",
    shape: "labelled",
    source: "coinMetrics",
    unit: "billion US$ a day",
    data: bitcoinWeekdays,
  },
  letters: {
    label: "Letter frequency",
    shape: "labelled",
    source: "approximate",
    // Of no text in particular, so other figures are as good.
    mayChange: true,
    maxStep: 0.9,
    unit: "%",
    data: letterFrequency,
  },
  bitcoinPrice: {
    label: "Bitcoin closing price",
    shape: "dated",
    source: "coinMetrics",
    unit: "thousand US$",
    data: bitcoinPrices,
  },
  bitcoinTransactions: {
    label: "Bitcoin transactions per day",
    shape: "dated",
    source: "coinMetrics",
    unit: "thousand transactions",
    data: bitcoinTransactions,
  },
  ethereumTransactions: {
    label: "Ethereum transactions per day",
    shape: "dated",
    source: "coinMetrics",
    unit: "million transactions",
    data: ethereumTransactions,
  },
  bitcoinWeeks: {
    label: "Bitcoin price by week",
    shape: "candles",
    source: "coinMetrics",
    unit: "thousand US$",
    notes: { candlestick: "Highest and lowest of the daily closing prices" },
    data: bitcoinWeeks,
  },
  bitcoinMonths: {
    label: "Bitcoin price by month",
    shape: "candles",
    source: "coinMetrics",
    unit: "thousand US$",
    notes: { candlestick: "Highest and lowest of the daily closing prices" },
    data: bitcoinMonths,
  },
  volumeByQuarter: {
    label: "Trading volume by quarter, to March 2026",
    shape: "series",
    source: "coinMetrics",
    unit: "billion US$ a day",
    // The ranking is the same in every quarter.
    notFor: ["bump"],
    data: volumeByQuarter,
  },
  stablecoinSupply: {
    label: "Stablecoin supply by month",
    shape: "series",
    source: "coinMetrics",
    unit: "billion US$",
    // The three smallest coins would be too low to see.
    notFor: ["ridgeline"],
    data: stablecoinSupply,
  },
  coinsByMonth: {
    label: "Ten large coins by month: Market Capitalization",
    shape: "series",
    source: "coinMetrics",
    unit: "billion US$",
    // Bitcoin is a hundred times the smallest: flat lines and empty rows.
    notFor: ["multiLine", "groupedBar", "ridgeline"],
    data: coinsByMonth,
  },
  coinVolatility: {
    label: "Five coins by month: volatility over the year before",
    shape: "series",
    source: "coinMetrics",
    unit: "%",
    // One coin's volatility added to another's means nothing.
    notFor: ["stackedBar", "stackedArea", "streamgraph"],
    data: coinVolatility,
  },
  countries: {
    label: "Countries: income and life expectancy",
    shape: "points",
    source: "approximate",
    options: {
      // Incomes span two powers of ten.
      xScale: "log",
      xLabel: "Income per person (thousand US$)",
      yLabel: "Life expectancy (years)",
      sizeLabel: "Population (millions)",
      pointNames: ["country", "countries"],
    },
    data: countryPoints,
  },
  countryRecords: {
    label: "Countries: six measures",
    shape: "records",
    source: "approximate",
    data: countryRecords,
  },
  coinRecords: {
    label: "Coins: six measures, May 2026",
    shape: "records",
    source: "coinMetrics",
    data: coinRecords,
  },
  coinRecords2025: {
    label: "Coins: six measures, June 2025",
    shape: "records",
    source: "coinMetrics",
    data: coinRecords2025,
  },
  lifeExpectancy: {
    label: "Life expectancy by country",
    shape: "geo",
    source: "worldBank",
    data: lifeExpectancy,
  },
  internetUse: {
    label: "People using the internet by country",
    shape: "geo",
    source: "worldBank",
    data: internetUse,
  },
  urbanShare: {
    label: "People living in towns and cities by country",
    shape: "geo",
    source: "worldBank",
    data: urbanShare,
  },
  stablecoins: {
    label: "Stablecoin supply by chain, May 2026",
    shape: "flows",
    source: "coinMetrics",
    data: stablecoins,
  },
  stablecoins2024: {
    label: "Stablecoin supply by chain, May 2024",
    shape: "flows",
    source: "coinMetrics",
    data: stablecoins2024,
  },
  stablecoins2022: {
    label: "Stablecoin supply by chain, May 2022",
    shape: "flows",
    source: "coinMetrics",
    data: stablecoins2022,
  },
  coinReturns: {
    label: "Coins: return and volatility",
    shape: "points",
    source: "coinMetrics",
    options: {
      xLabel: "Volatility over a year (%)",
      yLabel: "Return over a year (%)",
      sizeLabel: "Market Capitalization (billion US$)",
      pointNames: ["coin", "coins"],
    },
    data: coinPoints,
  },
  bitcoinVolume: {
    label: "Bitcoin: daily return and trading volume",
    shape: "points",
    source: "coinMetrics",
    options: {
      // Half the volume and double are as far from 1 on a log scale.
      xScale: "log",
      xLabel: "Trading volume (times the day before)",
      yLabel: "Daily return (%)",
      pointNames: ["day", "days"],
    },
    data: bitcoinVolumeReturns,
  },
  coinCorrelations: {
    label: "Coins: how closely prices moved together, year to May 2026",
    shape: "matrix",
    source: "coinMetrics",
    unit: "%",
    // A chord diagram shows amounts moving from one to another.
    notFor: ["chord"],
    notes: { heatmap: "Correlation of daily returns (%)" },
    data: coinCorrelations,
  },
  coinCorrelations2025: {
    label: "Coins: how closely prices moved together, year to June 2025",
    shape: "matrix",
    source: "coinMetrics",
    unit: "%",
    notFor: ["chord"],
    notes: { heatmap: "Correlation of daily returns (%)" },
    data: coinCorrelations2025,
  },
  phones: {
    label: "Phone switches (made up)",
    shape: "matrix",
    source: "madeUp",
    unit: "thousand customers",
    maxStep: 2,
    notes: { heatmap: "Thousand customers, from row to column" },
    data: phoneSwitches,
  },
  // Made-up data comes after the real data of its shape, so that a chart
  // opens with real figures.
  scores: {
    label: "Test scores (made up)",
    shape: "numbers",
    source: "madeUp",
    unit: "points",
    data: testScores,
    options: { yLabel: "Students", valueNames: ["student", "students"] },
  },
  temperatures: {
    label: "Temperatures (made up)",
    shape: "numbers",
    source: "madeUp",
    unit: "°C",
    maxStep: 3,
    data: temperatures,
    options: { yLabel: "Days", valueNames: ["day", "days"] },
  },
  visitors: {
    label: "Visitors by day of the week (made up)",
    shape: "labelled",
    source: "madeUp",
    unit: "visitors",
    // Enough for the days to change places in a ranking.
    maxStep: 25,
    data: visitorsPerDay,
  },
  steps: {
    label: "Steps walked per day (made up)",
    shape: "dated",
    source: "madeUp",
    unit: "thousand steps",
    maxStep: 0.9,
    data: steps,
  },
  sharePrices: {
    label: "Price of a share by day (made up)",
    shape: "candles",
    source: "madeUp",
    unit: "US$",
    maxStep: 3,
    data: sharePrices,
  },
  fruitQuarters: {
    label: "Fruit sales by quarter (made up)",
    shape: "series",
    source: "madeUp",
    unit: "tonnes",
    maxStep: 6,
    data: fruitQuarters,
  },
  clusters: {
    label: "Three clusters of points (made up)",
    shape: "points",
    source: "madeUp",
    maxStep: 4,
    options: {
      xLabel: "Position across",
      yLabel: "Position up",
      pointNames: ["point", "points"],
    },
    data: clusters,
  },
  phoneRecords: {
    label: "Phones: five measures (made up)",
    shape: "records",
    source: "madeUp",
    // In percent of each measure's largest value.
    maxStep: 8,
    data: phoneRecords,
  },
  fruitFlows: {
    label: "Fruit from farms to buyers (made up)",
    shape: "flows",
    source: "madeUp",
    maxStep: 8,
    data: fruitFlows,
  },
  d3: {
    label: "D3 modules",
    shape: "graph",
    source: "d3",
    notes: { adjacencyMatrix: "Each row imports the columns marked" },
    data: d3Graph,
  },
  chainProjects: {
    label: "Cryptocurrency projects and the chains they are built for",
    shape: "graph",
    source: "openDevData",
    notes: { adjacencyMatrix: "Each row is built for the columns marked" },
    data: chainProjects,
  },
  coinLinks: {
    label: "Coins whose prices move closely together",
    shape: "graph",
    source: "coinMetrics",
    notes: { adjacencyMatrix: "Marked pairs move closely together" },
    data: coinLinks,
  },
  d3Tree: {
    label: "D3 modules by purpose",
    shape: "hierarchy",
    source: "d3",
    data: d3Tree,
  },
  ecosystems: {
    label: "Cryptocurrency ecosystems and their largest projects",
    shape: "hierarchy",
    source: "openDevData",
    data: ecosystemTree,
  },
  life: {
    label: "Tree of life (simplified)",
    shape: "hierarchy",
    source: "approximate",
    data: treeOfLife,
  },
} satisfies Record<string, DatasetEntry>;

export type DatasetKey = keyof typeof datasets;

export const sizes = {
  small: { label: "Small", size: { width: 240, height: 240 } },
  medium: { label: "Medium", size: { width: 360, height: 360 } },
  wide: { label: "Wide", size: { width: 600, height: 300 } },
  // The height of the room between the header and the footer, measured
  // once the chart is in the page, at this size's shape: as wide as that
  // makes it, or the room's width if less.
  fill: { label: "Large", size: { width: 900, height: 600 }, fill: true },
} satisfies Record<string, { label: string; size: ChartSize; fill?: boolean }>;

export type SizeKey = keyof typeof sizes;

/**
 * The size the page opens with. A phone's window is tall and narrow, so any
 * size but the filling one leaves a gap over the controls. The width is the
 * one App.css calls a phone.
 */
export const startSize: {
  phone: string;
  onPhone: SizeKey;
  elsewhere: SizeKey;
} = { phone: "(max-width: 600px)", onPhone: "fill", elsewhere: "medium" };

/**
 * The options each chart type is drawn with. Charts hold no defaults
 * (CONTRACT.md rule 4), so these are their only values. The label is
 * added per chart from `messages`.
 */
export const chartOptions: {
  [K in ChartType]: Omit<OptionsOf<K>, "label">;
} = {
  histogram: {
    margin: 30,
    duration: 750,
    thresholds: 5,
    yLabel: "Count",
    valueNames: ["value", "values"],
  },
  boxPlot: { margin: 30, duration: 750 },
  density: { margin: 30, duration: 750 },
  beeswarm: { margin: 30, duration: 750 },
  bar: { margin: 30, duration: 750 },
  pie: { margin: 20, duration: 750, hole: 0 },
  donut: { margin: 20, duration: 750, hole: 0.5 },
  // The margin holds the labels, written outside the plot.
  radialBar: { margin: 50, duration: 750, hole: 0.25 },
  timeSeries: { margin: 30, duration: 750, symbol: "circle" },
  line: { margin: 30, duration: 750, symbol: "none" },
  area: { margin: 30, duration: 750 },
  calendar: { margin: 10, duration: 750 },
  candlestick: {
    margin: 30,
    duration: 750,
    widthBy: "volume",
    words: {
      rising: "Rose",
      falling: "Fell",
      open: "Opening price",
      high: "Highest",
      low: "Lowest",
      close: "Closing price",
      volume: "Traded",
      trades: "Trades",
    },
  },
  force: { margin: 20, duration: 750 },
  arcDiagram: { margin: 20, duration: 750 },
  adjacencyMatrix: {
    margin: 10,
    duration: 750,
  },
  tidyTree: { margin: 10, duration: 750, layout: "tree" },
  dendrogram: { margin: 10, duration: 750, layout: "cluster" },
  radialTree: { margin: 10, duration: 750 },
  treemap: { margin: 10, duration: 750 },
  circlePacking: { margin: 10, duration: 750 },
  sunburst: { margin: 10, duration: 750 },
  icicle: { margin: 10, duration: 750 },
  multiLine: { margin: 30, duration: 750 },
  groupedBar: { margin: 30, duration: 750 },
  stackedBar: { margin: 30, duration: 750 },
  stackedArea: { margin: 30, duration: 750, offset: "none" },
  streamgraph: { margin: 30, duration: 750, offset: "wiggle" },
  ridgeline: { margin: 30, duration: 750 },
  bump: { margin: 30, duration: 750 },
  scatter: { margin: 30, duration: 750, sized: false, xScale: "linear" },
  bubble: { margin: 30, duration: 750, sized: true, xScale: "linear" },
  voronoi: { margin: 30, duration: 750, xScale: "linear" },
  contour: {
    margin: 30,
    duration: 750,
    bandwidth: 18,
    xScale: "linear",
    levelWords: ["Sparser", "Denser"],
  },
  hexbin: { margin: 30, duration: 750, radius: 12, xScale: "linear" },
  heatmap: {
    margin: 10,
    duration: 750,
  },
  chord: { margin: 10, duration: 750 },
  parallelCoordinates: { margin: 20, duration: 750 },
  radar: { margin: 10, duration: 750 },
  // Sorted by the first field, until a heading is selected.
  table: {
    margin: 0,
    duration: 750,
    sortBy: 0,
    nameHeading: "Name",
    bars: false,
  },
  choropleth: { margin: 10, duration: 750 },
  sankey: { margin: 10, duration: 750 },
  // Africa and Europe face the viewer.
  globe: { margin: 10, duration: 750, center: [15, 15] },
  hierarchy: {
    margin: 10,
    duration: 750,
    // The chart's name size, so the layout grows with it.
    fontSize: nameSize,
    wrapWidth: 7,
    // An estimate: the average width of a character in a sans-serif font.
    measure: (text, fontSize) => text.length * fontSize * 0.55,
    fitHeight: true,
    paddingY: 10,
  },
};

/** Text the app builds from data, kept here so a locale can replace it. */
export const messages = {
  /**
   * The chart's accessible name, such as "Histogram of 14 values" or
   * "Force graph of 21 nodes and 26 links".
   */
  chartName: (chart: string, { shape, data }: ShapedData) => {
    switch (shape) {
      case "graph":
        return `${chart} of ${data.nodes.length} nodes and ${data.links.length} links`;
      case "hierarchy":
        return `${chart} of ${countNodes(data)} nodes`;
      case "series":
        return `${chart} of ${data.series.length} series over ${data.x.length} values`;
      case "points":
        return `${chart} of ${data.length} points`;
      case "matrix":
        return `${chart} of ${data.names.length} rows and columns`;
      case "candles":
        return `${chart} of ${data.candles.length} periods`;
      case "records":
        return `${chart} of ${data.rows.length} rows on ${data.fields.length} fields`;
      case "geo":
        return `${chart} of ${data.regions.length} countries`;
      case "flows":
        return `${chart} of ${data.links.length} flows between ${data.nodes.length} nodes`;
      default:
        return `${chart} of ${data.length} values`;
    }
  },
  /**
   * The headings the Chart drop-down groups charts under, one per data
   * shape, in the order they are listed.
   */
  chartGroups: {
    numbers: "Numbers",
    labelled: "Labelled values",
    dated: "Values over time",
    candles: "Prices by period",
    graph: "Networks",
    hierarchy: "Trees",
    series: "Series",
    points: "Points",
    matrix: "Matrices",
    records: "Tables",
    geo: "Maps",
    flows: "Flows",
  } satisfies Record<Shape, string>,
  /** The titles of the drop-downs in the control bar. */
  chart: "Chart",
  data: "Data",
  size: "Size",
  /** The animation toggle's name; aria-pressed tells whether it is on. */
  animate: "Animate",
  /** The name of the group that holds the controls. */
  controls: "Chart controls",
};

/** The About page's words, and what it credits besides the data. */
export const about = {
  title: "About D3 Strategy",
  intro:
    "A demo of charts made with D3 (Data-Driven Documents) that work in any framework: D3 draws and updates each chart, and the page only gives it a place, data and options.",
  /** The link back to the charts: a symbol, named by its label. */
  close: { label: "Back to the charts", symbol: "×", url: "#" },
  creditsTitle: "Where the data comes from",
  licenseLabel: "License:",
  others: [
    {
      name: "Natural Earth, through world-atlas",
      url: "https://github.com/topojson/world-atlas",
      license: {
        name: "Public domain, and Internet Systems Consortium License",
        url: "https://github.com/topojson/world-atlas#readme",
      },
      note: "The country borders on the maps.",
    },
  ] satisfies Source[],
};

/** The page about the chart on show: the link in the controls, its words. */
export const chartInfo = {
  label: "About this chart",
  url: "#about-chart",
  uses: "Drawn with",
  /** Before the type of chart, and between it and the site's name. */
  readMore: "Read more about",
  at: "at the site",
  values: "Names and values",
};

/** The About page's address, and the header's link to it. */
export const aboutLink = {
  label: "About and data sources",
  symbol: "?",
  url: "#about",
};

/** The site's name, who made it, and where its code lives. */
export const site = {
  title: "D3 Strategy",
  by: "by",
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
