// src/charts/core/shapes.ts
// The data shapes the demo's charts draw, by name. The registry
// (registry.ts) says which shape each chart accepts, and the presets
// (src/presets.ts) tag each data set with its shape, so a chart is only
// given data it can draw.

/** A value with a name, such as sales of one product. */
export type LabelledValue = { label: string; value: number };

/** A value at a point in time, such as one day's reading. */
export type DatedValue = { date: Date; value: number };

/** A node in a graph, named by a unique id. */
export type GraphNode = { id: string };

/** A link between two nodes, by their ids. */
export type GraphLink = { source: string; target: string };

/** Nodes and the links between them. */
export type Graph = { nodes: GraphNode[]; links: GraphLink[] };

/**
 * A node in a tree, with its children. `href` makes the node a link and
 * `description` is its hover text.
 */
export type TreeNode = {
  name: string;
  href?: string;
  description?: string;
  children?: TreeNode[];
};

/** One named series: a value for each x of the `Series` it belongs to. */
export type SeriesLine = { name: string; values: number[] };

/**
 * Named series over the same x: categories or dates, in order. Each
 * series has one value per x, in the same order.
 */
export type Series = { x: string[] | Date[]; series: SeriesLine[] };

/**
 * A point on a plane. `size`, such as a population, sets a bubble's area;
 * `label` names the point in hover text and labels.
 */
export type Point = { x: number; y: number; size?: number; label?: string };

/**
 * A square table of values between named things: `values[i][j]` is the
 * value from `names[i]` to `names[j]`, such as people moving between
 * places. There is one row and one column per name.
 */
export type Matrix = { names: string[]; values: number[][] };

/** A measure each row of `Records` has, such as income, with its unit. */
export type RecordField = {
  name: string;
  unit?: string;
  /** The values are changes: up, with a plus, or down. */
  change?: boolean;
};

/** One named row of `Records`: a value for each field, in field order. */
export type RecordRow = { label: string; values: number[] };

/**
 * Rows measured on the same fields, such as countries by income, life
 * expectancy and population. Each row has one value per field, in the
 * order of `fields`; charts keep that order (a radar's axes, the axes of
 * parallel coordinates).
 */
export type Records = { fields: RecordField[]; rows: RecordRow[] };

/**
 * One country's value in `Geo`. `id` is its ISO 3166-1 numeric code as a
 * three-digit string, such as "076" for Brazil: the id the world map
 * (world-atlas) gives its shape.
 */
export type GeoRegion = { id: string; name: string; value: number };

/**
 * One measure for countries of the world, such as life expectancy. Charts
 * draw the borders from their own world map and match regions to it by
 * id; a country with no region here has no value.
 */
export type Geo = { unit?: string; regions: GeoRegion[] };

/** A node of `Flows`, named by a unique id. */
export type FlowNode = { id: string };

/** An amount flowing from one node to another, by their ids. */
export type FlowLink = { source: string; target: string; value: number };

/**
 * Amounts flowing between named things, such as money from income to
 * spending, or stablecoins to the chains they sit on. Every link has an
 * amount above zero, in `unit`, and no path of links leads back to where
 * it started (no cycles), so the flow runs one way.
 */
export type Flows = { unit?: string; nodes: FlowNode[]; links: FlowLink[] };

/**
 * What a price did in one period, such as a week: the price it opened and
 * closed at, the highest and lowest it reached, and how much was traded.
 * `end` is when the period ends, which is when the next one starts.
 */
export type Candle = {
  start: Date;
  end: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** The number of trades, where it is known. */
  trades?: number;
};

/** A price by period. The volumes have a unit of their own. */
export type Candles = { volumeUnit?: string; candles: Candle[] };

export type Shapes = {
  /** A list of numbers, such as measurements. */
  numbers: number[];
  /** Named values, such as sales per product. */
  labelled: LabelledValue[];
  /** Values over time, such as a daily reading. */
  dated: DatedValue[];
  /** A price by period: opening, highest, lowest, closing, and the volume. */
  candles: Candles;
  /** Nodes and links, such as packages and their dependencies. */
  graph: Graph;
  /** A tree from one root, such as a topic and its parts. */
  hierarchy: TreeNode;
  /** Named series over the same categories or dates, such as sales per
   * product per quarter. */
  series: Series;
  /** Points on a plane, such as countries by income and life expectancy. */
  points: Point[];
  /** A square table between named things, such as moves between phones. */
  matrix: Matrix;
  /** Rows measured on the same fields, such as countries by several
   * measures. */
  records: Records;
  /** A value for each country, such as life expectancy, on a map. */
  geo: Geo;
  /** Amounts flowing one way between named things, such as a budget. */
  flows: Flows;
};

export type Shape = keyof Shapes;

/** Data tagged with its shape. Checking `shape` narrows `data`. */
export type ShapedData = {
  [S in Shape]: { shape: S; data: Shapes[S] };
}[Shape];
