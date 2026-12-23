// src/charts/hierarchy/hierarchyLayout.ts
/**
 * The layout of a hierarchy map (hierarchyMap.ts): where each node, link
 * and hover box goes, with no DOM. A chart draws it in the browser; a site
 * can also call it at build time and draw static SVG from the result.
 *
 * Another project can copy it unchanged, with shapes.ts for the `TreeNode`
 * type: it needs only d3-hierarchy and d3-shape.
 */
import {
  hierarchy,
  tree,
  type HierarchyNode,
  type HierarchyPointNode,
} from "d3-hierarchy";
import { linkHorizontal } from "d3-shape";
import type { TreeNode } from "@charts/core/shapes";

/** The root; a node with children, drawn as a pill; a node without, a dot. */
export type Kind = "root" | "branch" | "leaf";

export type HierarchyLayoutOptions = {
  /**
   * Font size of the branch and leaf labels, in the map's own units; the
   * root's is 1.25 times larger. Every gap in the layout scales with it.
   */
  fontSize: number;
  /** Branch labels wider than this, in em, wrap onto two lines. */
  wrapWidth: number;
  /**
   * The width of `text` at `fontSize`. The layout never measures the page
   * (CONTRACT.md rule 10), so the host supplies this: an estimate, or
   * widths from the font's own metrics. `kind` says which label it is, for
   * a host that draws the root or branches in a bolder, wider weight.
   */
  measure: (text: string, fontSize: number, kind: Kind) => number;
};

/** A node with its place on the map. */
export type Placed = {
  /** Unique per node: its kind and the names on its path from the root. */
  key: string;
  kind: Kind;
  node: TreeNode;
  /** 1: right of the root, -1: left, 0: the root itself. */
  side: 1 | -1 | 0;
  x: number;
  y: number;
  /** The label, on one or two lines, relative to the node's position. */
  lines: { text: string; y: number }[];
  /** Size of the label's pill (root and branches); 0 for a leaf. */
  width: number;
  height: number;
  fontSize: number;
  /** The link from the node's parent; the root has none. */
  path?: string;
};

/**
 * One of the root's children with everything under it, and the box behind
 * them that hover tints.
 */
export type Group = {
  key: string;
  /** The root's child first, then the nodes under it, parents first. */
  nodes: Placed[];
  box: { x: number; y: number; width: number; height: number; rx: number };
};

export type Bounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/**
 * Splits the root's children into a right and a left side with about the
 * same number of leaves, keeping their order: the first ones go right.
 */
function splitIndex(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  let best = counts.length;
  let bestDiff = Infinity;
  let running = 0;
  counts.forEach((count, i) => {
    running += count;
    const diff = Math.abs(total - 2 * running);
    if (i < counts.length - 1 && diff < bestDiff) {
      best = i + 1;
      bestDiff = diff;
    }
  });
  return best;
}

const link = linkHorizontal();
const curve = (source: [number, number], target: [number, number]) =>
  link({ source, target }) ?? "";

/**
 * Curve from the bottom of the root (0, top) to one of its children at
 * (x, y): it leaves the root straight down and reaches the child's level,
 * with no corners.
 */
const drop = (top: number, x: number, y: number) =>
  `M0,${top}C0,${y},${x / 2},${y},${x},${y}`;

/**
 * Lays out a tree of any depth in the map's own units, with the root
 * centred on x = 0. The root's children are split between the right and
 * the left; each level under them is a column further out, as wide as its
 * longest label. A node with children is a pill, one without a dot.
 */
export function hierarchyLayout(
  data: TreeNode,
  { fontSize: fs, wrapWidth, measure }: HierarchyLayoutOptions,
): { root?: Placed; groups: Group[]; bounds: Bounds } {
  const branches = data.children ?? [];
  if (!data.name && branches.length === 0) {
    return { groups: [], bounds: { left: 0, right: 0, top: 0, bottom: 0 } };
  }

  const rootFs = fs * 1.25;
  /** Vertical distance between two leaves. */
  const row = fs * 1.4;
  /** Extra space between two branches' leaves, in rows. */
  const branchGap = 0.5;
  const pad = {
    pill: fs * 0.75,
    gap: fs * 1.5,
    dot: fs * 0.5,
    edge: fs * 0.25,
    /** Space between a branch's labels and the edge of its box. */
    box: fs * 0.25,
  };

  /** Splits a long branch label into two lines of about the same width. */
  const wrap = (label: string): string[] => {
    if (measure(label, fs, "branch") <= wrapWidth * fs) return [label];
    const words = label.split(" ");
    let best = [label];
    let bestWidth = Infinity;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const width = Math.max(
        ...lines.map((line) => measure(line, fs, "branch")),
      );
      if (width < bestWidth) {
        best = lines;
        bestWidth = width;
      }
    }
    return best;
  };
  /** Lines centred on the node. */
  const stack = (lines: string[], size: number) =>
    lines.map((text, n) => ({
      text,
      y: (n - (lines.length - 1) / 2) * size * 1.2,
    }));

  const rootWidth = measure(data.name, rootFs, "root") + 2 * pad.pill;
  const rootHeight = rootFs * 1.8;
  // The root's pill sits above the first row; branches leave from its bottom.
  const rootBottom = -pad.gap;
  const rootY = rootBottom - rootHeight / 2;
  const root: Placed = {
    key: `root:${data.name}`,
    kind: "root",
    node: data,
    side: 0,
    x: 0,
    y: rootY,
    lines: stack([data.name], rootFs),
    width: rootWidth,
    height: rootHeight,
    fontSize: rootFs,
  };
  const groups: Group[] = [];

  /** A node's label and the room it takes, before it is placed. */
  type Sized = {
    kind: "branch" | "leaf";
    lines: string[];
    /** The pill's size; 0 for a leaf. */
    width: number;
    height: number;
    /** Width from the column's left edge: the pill, or the dot and name. */
    reach: number;
    /** Height it needs between its neighbors. */
    span: number;
  };
  const size = (node: TreeNode): Sized => {
    if (node.children?.length) {
      const lines = wrap(node.name);
      const width =
        Math.max(...lines.map((l) => measure(l, fs, "branch"))) + 2 * pad.pill;
      const height = fs * (0.6 + 1.2 * lines.length);
      return {
        kind: "branch",
        lines,
        width,
        height,
        reach: width,
        span: height,
      };
    }
    return {
      kind: "leaf",
      lines: [node.name],
      width: 0,
      height: 0,
      reach: pad.dot + measure(node.name, fs, "leaf"),
      span: row,
    };
  };

  type Node = HierarchyPointNode<TreeNode>;
  const split = splitIndex(
    branches.map((b) => Math.max(1, hierarchy(b).leaves().length)),
  );
  const sides = [
    { side: 1 as const, parts: branches.slice(0, split) },
    { side: -1 as const, parts: branches.slice(split) },
  ];

  const extent = { 1: 0, [-1]: 0 } as Record<1 | -1, number>;
  let bottom = 0;
  for (const { side, parts } of sides) {
    if (parts.length === 0) continue;
    const top = hierarchy<TreeNode>({ name: data.name, children: parts });
    const sized = new Map<HierarchyNode<TreeNode>, Sized>();
    for (const n of top.descendants()) if (n.depth) sized.set(n, size(n.data));
    const sizeOf = (n: HierarchyNode<TreeNode>) => sized.get(n)!;

    // D3's tidy tree sets the vertical positions: neighbors far enough
    // apart for their labels, with extra space between cousins and between
    // the root's children, and each parent centred on its children.
    const placed = tree<TreeNode>()
      .nodeSize([row, 1])
      .separation(
        (a, b) =>
          Math.max(1, (sizeOf(a).span + sizeOf(b).span) / (2 * row)) +
          // The root's children are in boxes of their own, so they are
          // set apart like cousins.
          (a.parent === b.parent && a.depth > 1 ? 0 : branchGap),
      )(top);
    const nodes = placed.descendants().filter((n) => n.depth > 0);

    // A column per level, only as wide as that side's labels at that level.
    const levels = largest(nodes, (n) => n.depth);
    const pillWidth: number[] = [];
    const left: number[] = [];
    let x = pad.gap;
    for (let depth = 1; depth <= levels; depth++) {
      const here = nodes.filter((n) => n.depth === depth);
      pillWidth[depth] = largest(here, (n) => sizeOf(n).width);
      left[depth] = x;
      x += largest(here, (n) => sizeOf(n).reach) + pad.gap;
    }
    /** The node's x: a pill's centre, or a leaf's dot. */
    const xOf = (n: Node) =>
      sizeOf(n).kind === "branch"
        ? left[n.depth] + pillWidth[n.depth] / 2
        : left[n.depth];
    /** Where links reach the node, on the side toward the root. */
    const innerOf = (n: Node) =>
      sizeOf(n).kind === "branch"
        ? xOf(n) - sizeOf(n).width / 2
        : xOf(n) - pad.dot / 2;
    /** Where links leave the node, away from the root. */
    const outerOf = (n: Node) => xOf(n) + sizeOf(n).width / 2;
    const outer =
      largest(nodes, (n) =>
        sizeOf(n).kind === "branch" ? outerOf(n) : xOf(n) + sizeOf(n).reach,
      ) + pad.edge;
    extent[side] = outer;

    // Both sides start at the top (y = 0).
    const shift = -Math.min(...nodes.map((n) => n.x - sizeOf(n).span / 2));
    const yOf = (n: Node) => n.x + shift;
    const keyOf = (n: Node) =>
      `${sizeOf(n).kind}:${n
        .ancestors()
        .reverse()
        .map((a) => a.data.name)
        .join("/")}`;

    for (const child of placed.children ?? []) {
      const members: Placed[] = child.descendants().map((n) => {
        const { kind, lines, width, height } = sizeOf(n);
        const y = yOf(n);
        const parent = n.parent!;
        return {
          key: keyOf(n),
          kind,
          node: n.data,
          side,
          x: side * xOf(n),
          y,
          lines: stack(lines, fs),
          width,
          height,
          fontSize: fs,
          path:
            parent.depth === 0
              ? drop(rootBottom, side * innerOf(n), y)
              : curve(
                  [side * outerOf(parent), yOf(parent)],
                  [side * innerOf(n), y],
                ),
        };
      });
      // The box around the child and everything under it.
      const all = child.descendants();
      const boxTop =
        Math.min(...all.map((n) => yOf(n) - sizeOf(n).span / 2)) - pad.box;
      const boxBottom =
        Math.max(...all.map((n) => yOf(n) + sizeOf(n).span / 2)) + pad.box;
      const inner = innerOf(child) - pad.box;
      groups.push({
        key: members[0].key,
        nodes: members,
        box: {
          x: side === 1 ? inner : -outer,
          y: boxTop,
          width: outer - inner,
          height: boxBottom - boxTop,
          rx: fs * 0.75,
        },
      });
      bottom = Math.max(bottom, boxBottom);
    }
  }

  return {
    root,
    groups,
    bounds: {
      left: Math.max(extent[-1], rootWidth / 2),
      right: Math.max(extent[1], rootWidth / 2),
      top: rootY - root.height / 2,
      bottom,
    },
  };
}

/** The largest value, or 0 for none. */
function largest<T>(items: T[], value: (item: T) => number): number {
  return Math.max(0, ...items.map(value));
}
