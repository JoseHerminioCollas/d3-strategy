// The data sets and chart sizes the demo can show. Like the chart registry
// (src/charts/core/registry.ts), each entry has a label for the UI. Each data set
// is tagged with its shape (src/charts/core/shapes.ts), and is offered only to
// charts that draw that shape. Data sets from goatstone/d3-frame: line
// quality, letter frequency. Module descriptions: d3js.org.
import type { ChartSize } from "@charts/core/contract";
import { nameSize } from "@charts/core/labelParts";
import type { ChartType, OptionsOf } from "@charts/core/registry";
import type {
  DatedValue,
  Flows,
  Point,
  Records,
  Shape,
  ShapedData,
  Shapes,
  TreeNode,
} from "@charts/core/shapes";
import type { PointsOptions } from "@charts/points/pointsParts";

/**
 * Chart options a data set of each shape may set, because they suit the
 * data rather than the chart, such as a log scale for incomes. Every chart
 * of that shape takes them.
 */
type DatasetOptions = {
  points: Partial<PointsOptions>;
};

/**
 * A data set entry: its data must match the entry's shape. `maxStep`
 * replaces `animation.maxStep` for data whose values need a smaller or
 * larger step, and `options` replace the chart's own (`chartOptions`)
 * when this data set is drawn.
 */
type DatasetEntry = {
  [S in Shape]: {
    label: string;
    shape: S;
    data: Shapes[S];
    maxStep?: number;
    options?: S extends keyof DatasetOptions ? DatasetOptions[S] : never;
  };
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

/**
 * Made-up daily step counts, in thousands, for 16 weeks from Monday 1
 * January 2024: a monthly rhythm, more on weekends and a small fixed
 * wiggle. A formula rather than random numbers, so the data set is the
 * same on every load.
 */
const steps = daily(
  [2024, 1, 1],
  Array.from({ length: 16 * 7 }, (_, i) => {
    const weekend = i % 7 >= 5 ? 2.5 : 0;
    const rhythm = 2.5 * Math.sin((i / 30) * 2 * Math.PI);
    const wiggle = ((i * 37) % 10) / 10;
    return Math.round((7 + rhythm + weekend + wiggle) * 10) / 10;
  }),
);

/**
 * Made-up weekly visits to a site by device, in thousands, for 12 weeks
 * from Monday 1 January 2024: phones grow, desktops fall, tablets hold.
 * A formula, so the data set is the same on every load.
 */
const deviceWeeks = Array.from(
  { length: 12 },
  (_, i) => new Date(2024, 0, 1 + 7 * i),
);
const devices = {
  x: deviceWeeks,
  series: [
    { name: "Phone", base: 40, trend: 2.5 },
    { name: "Desktop", base: 45, trend: -1.5 },
    { name: "Tablet", base: 12, trend: 0 },
  ].map(({ name, base, trend }, s) => ({
    name,
    values: deviceWeeks.map((_, i) =>
      Math.round(base + trend * i + (((i + s) * 7) % 5) - 2),
    ),
  })),
};

/**
 * Twenty countries by income per person (GDP per head, thousands of US
 * dollars), life expectancy at birth (years) and population (millions):
 * rounded figures for about 2022, to show the pattern, not to cite.
 */
const countries = [
  ["United States", 76, 77.5, 333],
  ["China", 12.7, 78, 1412],
  ["India", 2.4, 67.7, 1417],
  ["Japan", 34, 84, 125],
  ["Germany", 48.7, 80.7, 84],
  ["Brazil", 8.9, 73.4, 215],
  ["Nigeria", 2.2, 53, 218],
  ["Mexico", 11.5, 75, 127],
  ["Indonesia", 4.8, 68, 275],
  ["Russia", 15.3, 72.5, 144],
  ["Ethiopia", 1, 65, 123],
  ["Egypt", 4.3, 70, 111],
  ["Vietnam", 4.2, 74.5, 98],
  ["Bangladesh", 2.7, 73.7, 171],
  ["Pakistan", 1.6, 66, 236],
  ["United Kingdom", 46, 81, 67],
  ["France", 41, 82, 68],
  ["Norway", 106, 83, 5.5],
  ["Australia", 65, 83, 26],
  ["South Africa", 6.8, 62, 60],
] as const;

/**
 * More about eight of the countries: median age (years), share living in
 * towns and cities (%) and CO₂ emitted per person (tonnes a year), also
 * rounded figures for about 2022.
 */
const countryMeasures = [
  ["United States", 38.5, 83, 14.9],
  ["China", 38.5, 64, 8],
  ["India", 28, 36, 1.9],
  ["Japan", 48.5, 92, 8.5],
  ["Germany", 45, 78, 8],
  ["Brazil", 33.5, 87, 2.2],
  ["Nigeria", 18, 54, 0.6],
  ["Norway", 40, 84, 7.5],
] as const;

/** The eight countries on six fields, joined with `countries`. */
const countryRecords: Records = {
  fields: [
    { name: "Income", unit: "thousand US$" },
    { name: "Life expectancy", unit: "years" },
    { name: "Median age", unit: "years" },
    { name: "Urban", unit: "%" },
    { name: "CO₂", unit: "t per person" },
    { name: "Population", unit: "million" },
  ],
  rows: countryMeasures.map(([label, age, urban, co2]) => {
    const [, income, life, population] = countries.find(
      ([name]) => name === label,
    )!;
    return { label, values: [income, life, age, urban, co2, population] };
  }),
};

/**
 * Life expectancy at birth (years) in about 2022, rounded, for each
 * country on the world map: World Bank figures (SP.DYN.LE00.IN), keyed by
 * ISO 3166-1 numeric code and named as world-atlas names them. Left out:
 * places with no figure, and the Central African Republic, whose 2022
 * figure (19) is an error in the source.
 */
const lifeExpectancy = [
  ["004", "Afghanistan", 66],
  ["008", "Albania", 79],
  ["012", "Algeria", 76],
  ["024", "Angola", 64],
  ["032", "Argentina", 76],
  ["051", "Armenia", 75],
  ["036", "Australia", 83],
  ["040", "Austria", 81],
  ["031", "Azerbaijan", 74],
  ["044", "Bahamas", 74],
  ["050", "Bangladesh", 74],
  ["112", "Belarus", 74],
  ["056", "Belgium", 82],
  ["084", "Belize", 72],
  ["204", "Benin", 60],
  ["064", "Bhutan", 73],
  ["068", "Bolivia", 67],
  ["070", "Bosnia and Herz.", 77],
  ["072", "Botswana", 69],
  ["076", "Brazil", 75],
  ["096", "Brunei", 73],
  ["100", "Bulgaria", 74],
  ["854", "Burkina Faso", 61],
  ["108", "Burundi", 63],
  ["116", "Cambodia", 71],
  ["120", "Cameroon", 62],
  ["124", "Canada", 81],
  ["148", "Chad", 55],
  ["152", "Chile", 79],
  ["156", "China", 78],
  ["170", "Colombia", 77],
  ["178", "Congo", 65],
  ["188", "Costa Rica", 79],
  ["191", "Croatia", 78],
  ["192", "Cuba", 78],
  ["196", "Cyprus", 80],
  ["203", "Czechia", 79],
  ["384", "Côte d'Ivoire", 62],
  ["180", "Dem. Rep. Congo", 61],
  ["208", "Denmark", 81],
  ["262", "Djibouti", 66],
  ["214", "Dominican Rep.", 74],
  ["218", "Ecuador", 77],
  ["818", "Egypt", 71],
  ["222", "El Salvador", 72],
  ["226", "Eq. Guinea", 63],
  ["232", "Eritrea", 68],
  ["233", "Estonia", 78],
  ["231", "Ethiopia", 67],
  ["242", "Fiji", 67],
  ["246", "Finland", 81],
  ["250", "France", 82],
  ["266", "Gabon", 68],
  ["270", "Gambia", 65],
  ["268", "Georgia", 74],
  ["276", "Germany", 81],
  ["288", "Ghana", 65],
  ["300", "Greece", 81],
  ["304", "Greenland", 71],
  ["320", "Guatemala", 71],
  ["324", "Guinea", 60],
  ["624", "Guinea-Bissau", 64],
  ["328", "Guyana", 70],
  ["332", "Haiti", 64],
  ["340", "Honduras", 73],
  ["348", "Hungary", 76],
  ["352", "Iceland", 82],
  ["356", "India", 72],
  ["360", "Indonesia", 71],
  ["364", "Iran", 77],
  ["368", "Iraq", 72],
  ["372", "Ireland", 83],
  ["376", "Israel", 83],
  ["380", "Italy", 83],
  ["388", "Jamaica", 71],
  ["392", "Japan", 84],
  ["400", "Jordan", 77],
  ["398", "Kazakhstan", 74],
  ["404", "Kenya", 64],
  ["414", "Kuwait", 81],
  ["417", "Kyrgyzstan", 72],
  ["418", "Laos", 69],
  ["428", "Latvia", 74],
  ["422", "Lebanon", 78],
  ["426", "Lesotho", 57],
  ["430", "Liberia", 62],
  ["434", "Libya", 74],
  ["440", "Lithuania", 76],
  ["442", "Luxembourg", 83],
  ["807", "Macedonia", 74],
  ["450", "Madagascar", 63],
  ["454", "Malawi", 66],
  ["458", "Malaysia", 75],
  ["466", "Mali", 60],
  ["478", "Mauritania", 68],
  ["484", "Mexico", 74],
  ["498", "Moldova", 72],
  ["496", "Mongolia", 72],
  ["499", "Montenegro", 76],
  ["504", "Morocco", 75],
  ["508", "Mozambique", 63],
  ["104", "Myanmar", 67],
  ["516", "Namibia", 64],
  ["524", "Nepal", 70],
  ["528", "Netherlands", 82],
  ["540", "New Caledonia", 78],
  ["554", "New Zealand", 82],
  ["558", "Nicaragua", 74],
  ["562", "Niger", 60],
  ["566", "Nigeria", 54],
  ["408", "North Korea", 74],
  ["578", "Norway", 83],
  ["512", "Oman", 78],
  ["586", "Pakistan", 67],
  ["275", "Palestine", 77],
  ["591", "Panama", 79],
  ["598", "Papua New Guinea", 65],
  ["600", "Paraguay", 72],
  ["604", "Peru", 77],
  ["608", "Philippines", 69],
  ["616", "Poland", 77],
  ["620", "Portugal", 82],
  ["630", "Puerto Rico", 79],
  ["634", "Qatar", 82],
  ["642", "Romania", 75],
  ["643", "Russia", 73],
  ["646", "Rwanda", 68],
  ["728", "S. Sudan", 57],
  ["682", "Saudi Arabia", 77],
  ["686", "Senegal", 68],
  ["688", "Serbia", 75],
  ["694", "Sierra Leone", 61],
  ["703", "Slovakia", 77],
  ["705", "Slovenia", 81],
  ["090", "Solomon Is.", 70],
  ["706", "Somalia", 54],
  ["710", "South Africa", 65],
  ["410", "South Korea", 83],
  ["724", "Spain", 83],
  ["144", "Sri Lanka", 77],
  ["729", "Sudan", 66],
  ["740", "Suriname", 73],
  ["752", "Sweden", 83],
  ["756", "Switzerland", 84],
  ["760", "Syria", 73],
  ["762", "Tajikistan", 72],
  ["834", "Tanzania", 67],
  ["764", "Thailand", 75],
  ["626", "Timor-Leste", 67],
  ["768", "Togo", 62],
  ["780", "Trinidad and Tobago", 73],
  ["788", "Tunisia", 76],
  ["792", "Turkey", 78],
  ["795", "Turkmenistan", 70],
  ["800", "Uganda", 68],
  ["804", "Ukraine", 73],
  ["784", "United Arab Emirates", 80],
  ["826", "United Kingdom", 81],
  ["840", "United States of America", 77],
  ["858", "Uruguay", 76],
  ["860", "Uzbekistan", 72],
  ["548", "Vanuatu", 71],
  ["862", "Venezuela", 73],
  ["704", "Vietnam", 75],
  ["887", "Yemen", 68],
  ["894", "Zambia", 65],
  ["716", "Zimbabwe", 62],
  ["748", "eSwatini", 63],
] as const;

/**
 * Flows from rows of [from, to, amount]: the nodes where flows start, then
 * those where they end, each sorted by its total, largest first, with any
 * "Other …" node last.
 */
const flowsOf = (
  rows: readonly (readonly [string, string, number])[],
  unit: string,
): Flows => {
  const ordered = (end: 0 | 1) => {
    const totals = new Map<string, number>();
    for (const row of rows) {
      totals.set(row[end], (totals.get(row[end]) ?? 0) + row[2]);
    }
    const other = (id: string) => +id.startsWith("Other ");
    return [...totals.keys()].sort(
      (a, b) => other(a) - other(b) || totals.get(b)! - totals.get(a)!,
    );
  };
  return {
    unit,
    nodes: [...ordered(0), ...ordered(1)].map((id) => ({ id })),
    links: rows.map(([source, target, value]) => ({ source, target, value })),
  };
};

/**
 * The six largest stablecoins and the chains they sit on, in billions of
 * US dollars: a DefiLlama snapshot (stablecoins.llama.fi) of 19 December
 * 2026, rounded. Chains holding under 4 billion of these coins are put
 * together as "Other chains".
 */
const stablecoins = [
  ["USDT", "Ethereum", 64.9],
  ["USDT", "Tron", 88.9],
  ["USDT", "BSC", 9.2],
  ["USDT", "Solana", 2.0],
  ["USDT", "Other chains", 5.0],
  ["USDC", "Ethereum", 43.8],
  ["USDC", "BSC", 1.5],
  ["USDC", "Solana", 6.2],
  ["USDC", "Hyperliquid", 5.6],
  ["USDC", "Base", 4.2],
  ["USDC", "Other chains", 8.1],
  ["USDe", "Ethereum", 2.6],
  ["USDe", "BSC", 0.1],
  ["USDe", "Solana", 0.3],
  ["USDe", "Base", 0.3],
  ["USDe", "Other chains", 1.5],
  ["USDS", "Ethereum", 4.4],
  ["DAI", "Ethereum", 3.1],
  ["DAI", "Other chains", 0.5],
  ["RLUSD", "Ethereum", 2.3],
  ["RLUSD", "Other chains", 0.7],
] as const;

/**
 * Stablecoins on seven smaller layer-1 chains, Hedera among them, in
 * millions of US dollars: the same DefiLlama snapshot. Coins other than
 * USDC, USDT, PYUSD and FUSD are put together as "Other coins".
 */
const smallerChains = [
  ["USDC", "Polkadot", 29.3],
  ["USDC", "Algorand", 58.4],
  ["USDC", "Cardano", 35.8],
  ["USDC", "Flow", 1.9],
  ["USDC", "Hedera", 25.4],
  ["USDC", "Fantom", 0.3],
  ["USDT", "Polkadot", 37.0],
  ["USDT", "Algorand", 0.8],
  ["USDT", "Cardano", 0.2],
  ["USDT", "Tezos", 27.3],
  ["USDT", "Hedera", 0.1],
  ["PYUSD", "Flow", 34.9],
  ["FUSD", "Fantom", 18.9],
  ["Other coins", "Algorand", 0.2],
  ["Other coins", "Cardano", 19.2],
  ["Other coins", "Tezos", 1.4],
  ["Other coins", "Fantom", 1.0],
] as const;

/**
 * Made-up points in three clusters of 30, on a 0–100 plane, for the
 * density and Voronoi charts. A seeded generator, so the data set is the
 * same on every load.
 */
const clusters: Point[] = (() => {
  // A linear congruential generator: the same numbers from the same seed.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Roughly normal: the sum of three uniforms, centred.
  const spread = () => random() + random() + random() - 1.5;
  // Whole numbers, kept on the plane.
  const onPlane = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  return [
    { x: 30, y: 65, s: 14 },
    { x: 68, y: 72, s: 9 },
    { x: 55, y: 28, s: 12 },
  ].flatMap(({ x, y, s }) =>
    Array.from({ length: 30 }, () => ({
      x: onPlane(x + 2 * s * spread()),
      y: onPlane(y + 2 * s * spread()),
    })),
  );
})();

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

type D3Module = keyof typeof d3Modules;

/** What each of D3's modules does, from its page on d3js.org. */
const d3Descriptions: Record<D3Module, string> = {
  array: "Array manipulation, ordering, searching, summarizing, etc.",
  axis: "Human-readable reference marks for scales.",
  brush: "Select a one- or two-dimensional region using the mouse or touch.",
  color: "Color manipulation and color space conversion.",
  dispatch: "Separate concerns using named callbacks.",
  drag: "Drag and drop SVG, HTML or Canvas using mouse or touch input.",
  ease: "Easing functions for smooth animation.",
  force: "Force-directed graph layout using velocity Verlet integration.",
  format: "Format numbers for human consumption.",
  hierarchy: "Layout algorithms for visualizing hierarchical data.",
  interpolate:
    "Interpolate numbers, colors, strings, arrays, objects, whatever!",
  path: "Serialize Canvas path drawing calls to SVG.",
  quadtree: "Two-dimensional recursive spatial subdivision.",
  scale: "Encodings that map abstract data to visual representation.",
  selection: "Transform the DOM by selecting elements and joining to data.",
  shape: "Graphical primitives for visualization, such as lines and areas.",
  time: "A calculator for humanity's peculiar conventions of time.",
  "time-format": "Parse and format times, inspired by strptime and strftime.",
  timer: "An efficient queue for managing thousands of concurrent animations.",
  transition: "Animated transitions for D3 selections.",
  zoom: "Pan and zoom SVG, HTML or Canvas using mouse or touch input.",
};

/** D3's modules, grouped by what they are for. */
const d3Groups: { name: string; description: string; modules: D3Module[] }[] = [
  {
    name: "Data",
    description: "Summarize, format and parse numbers, dates and times.",
    modules: ["array", "format", "time", "time-format"],
  },
  {
    name: "Scales and color",
    description: "Map data to positions, sizes and colors.",
    modules: ["scale", "color", "interpolate"],
  },
  {
    name: "Shapes and axes",
    description: "Draw lines, areas, arcs and the axes beside them.",
    modules: ["shape", "path", "axis"],
  },
  {
    name: "Layouts",
    description: "Place trees, networks and points.",
    modules: ["hierarchy", "force", "quadtree"],
  },
  {
    name: "Interaction",
    description: "Select elements and respond to the mouse and touch.",
    modules: ["selection", "dispatch", "drag", "brush", "zoom"],
  },
  {
    name: "Animation",
    description: "Move between states over time.",
    modules: ["transition", "ease", "timer"],
  },
];

/**
 * A much simplified tree of life, with leaves at different depths, from
 * Bacteria one level down to Primates five. Common groupings, not a
 * current classification.
 */
const lifeTree: TreeNode = {
  name: "Life",
  children: [
    { name: "Bacteria" },
    { name: "Archaea" },
    {
      name: "Eukaryotes",
      children: [
        {
          name: "Plants",
          children: [
            { name: "Mosses" },
            { name: "Ferns" },
            { name: "Conifers" },
            {
              name: "Flowering plants",
              children: [{ name: "Monocots" }, { name: "Eudicots" }],
            },
          ],
        },
        {
          name: "Fungi",
          children: [
            { name: "Yeasts" },
            { name: "Mushrooms" },
            { name: "Molds" },
          ],
        },
        {
          name: "Animals",
          children: [
            { name: "Sponges" },
            { name: "Jellyfish" },
            { name: "Insects" },
            {
              name: "Vertebrates",
              children: [
                { name: "Fish" },
                { name: "Amphibians" },
                { name: "Reptiles" },
                { name: "Birds" },
                {
                  name: "Mammals",
                  children: [
                    { name: "Primates" },
                    { name: "Rodents" },
                    { name: "Bats" },
                    { name: "Whales" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const d3Tree: TreeNode = {
  name: "D3",
  href: "https://d3js.org",
  description: "The JavaScript library for bespoke data visualization.",
  children: d3Groups.map(({ name, description, modules }) => ({
    name,
    href: "https://d3js.org/api",
    description,
    children: modules.map((module) => ({
      name: module,
      href: `https://d3js.org/d3-${module}`,
      description: d3Descriptions[module],
    })),
  })),
};

/** The number of nodes in a tree, its root included. */
const countNodes = (node: TreeNode): number =>
  1 + (node.children ?? []).reduce((sum, child) => sum + countNodes(child), 0);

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
  steps: {
    label: "Steps per day (thousands)",
    shape: "dated",
    maxStep: 0.5,
    data: steps,
  },
  fruitQuarters: {
    label: "Fruit sales by quarter",
    shape: "series",
    data: {
      x: ["Q1", "Q2", "Q3", "Q4"],
      series: [
        { name: "Apples", values: [30, 25, 35, 50] },
        { name: "Bananas", values: [45, 48, 44, 40] },
        { name: "Cherries", values: [5, 22, 15, 4] },
        { name: "Figs", values: [10, 18, 26, 12] },
      ],
    },
  },
  devices: {
    label: "Visits by device (thousands)",
    shape: "series",
    maxStep: 2,
    data: devices,
  },
  countries: {
    label: "Countries: income and life expectancy",
    shape: "points",
    maxStep: 1,
    options: {
      // Incomes span two powers of ten.
      xScale: "log",
      xLabel: "Income per person (thousand US$)",
      yLabel: "Life expectancy (years)",
      sizeLabel: "Population (millions)",
      pointNames: ["country", "countries"],
    },
    data: countries.map(
      ([label, x, y, size]): Point => ({ label, x, y, size }),
    ),
  },
  countryRecords: {
    label: "Countries: six measures",
    shape: "records",
    maxStep: 2,
    data: countryRecords,
  },
  lifeExpectancy: {
    label: "Life expectancy by country",
    shape: "geo",
    maxStep: 1,
    data: {
      unit: "years",
      regions: lifeExpectancy.map(([id, name, value]) => ({ id, name, value })),
    },
  },
  stablecoins: {
    label: "Stablecoins by chain (billion US$)",
    shape: "flows",
    // Under 1, so the amounts keep their tenths.
    maxStep: 0.5,
    data: flowsOf(stablecoins, "billion US$"),
  },
  smallerChains: {
    label: "Stablecoins on smaller chains (million US$)",
    shape: "flows",
    maxStep: 0.5,
    data: flowsOf(smallerChains, "million US$"),
  },
  clusters: {
    label: "Three clusters",
    shape: "points",
    maxStep: 2,
    data: clusters,
  },
  brands: {
    label: "Phone brand switches (made up)",
    shape: "matrix",
    maxStep: 2,
    // Made-up thousands of customers moving from the row's brand to the
    // column's, over a year; the diagonal is those who stayed.
    data: {
      names: ["Aster", "Birch", "Cedar", "Daisy", "Elm"],
      values: [
        [62, 14, 9, 5, 3],
        [18, 48, 11, 6, 2],
        [7, 12, 35, 8, 4],
        [4, 9, 6, 22, 3],
        [2, 3, 5, 4, 12],
      ],
    },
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
  d3Tree: {
    label: "D3 modules by purpose",
    shape: "hierarchy",
    data: d3Tree,
  },
  life: {
    label: "Tree of life (simplified)",
    shape: "hierarchy",
    data: lifeTree,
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
 * The options each chart type is drawn with. Charts hold no defaults
 * (CONTRACT.md rule 4), so these are their only values. The label is
 * added per chart from `messages`.
 */
export const chartOptions: {
  [K in ChartType]: Omit<OptionsOf<K>, "label">;
} = {
  histogram: { margin: 30, duration: 750, thresholds: 5, yLabel: "Count" },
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
  force: { margin: 20, duration: 750 },
  arcDiagram: { margin: 20, duration: 750 },
  adjacencyMatrix: {
    margin: 10,
    duration: 750,
    caption: "Each row imports the columns marked",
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
    caption: "From each row to each column",
  },
  chord: { margin: 10, duration: 750 },
  parallelCoordinates: { margin: 20, duration: 750 },
  radar: { margin: 10, duration: 750 },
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
    graph: "Networks",
    hierarchy: "Trees",
    series: "Series",
    points: "Points",
    matrix: "Tables",
    records: "Records",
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
