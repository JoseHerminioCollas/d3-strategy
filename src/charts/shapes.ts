// src/charts/shapes.ts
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

export type Shapes = {
  /** A list of numbers, such as measurements. */
  numbers: number[];
  /** Named values, such as sales per product. */
  labelled: LabelledValue[];
  /** Values over time, such as a daily reading. */
  dated: DatedValue[];
  /** Nodes and links, such as packages and their dependencies. */
  graph: Graph;
  /** A tree from one root, such as a topic and its parts. */
  hierarchy: TreeNode;
  /** Named series over the same categories or dates, such as sales per
   * product per quarter. */
  series: Series;
};

export type Shape = keyof Shapes;

/** Data tagged with its shape. Checking `shape` narrows `data`. */
export type ShapedData = {
  [S in Shape]: { shape: S; data: Shapes[S] };
}[Shape];
