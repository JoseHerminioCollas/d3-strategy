// src/charts/hierarchyLayout.ts
/**
 * The layout of a hierarchy map (hierarchyMap.ts): where each node, link
 * and hover box goes, with no DOM. A chart draws it in the browser; a site
 * can also call it at build time and draw static SVG from the result.
 *
 * Another project can copy it unchanged, with shapes.ts for the `TreeNode`
 * type (as collasenglish.xyz does): it needs only d3-hierarchy and d3-shape.
 */
import { hierarchy, tree } from "d3-hierarchy";
import { linkHorizontal } from "d3-shape";
import type { TreeNode } from "./shapes";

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
  /** Size of the label's pill (root and branches). */
  width: number;
  height: number;
  fontSize: number;
  /** The link from the node's parent; the root has none. */
  path?: string;
};

/** A branch with its leaves, and the box behind them that hover tints. */
export type Group = {
  key: string;
  /** The branch first, then its leaves. */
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
 * Splits the branches into a right and a left side with about the same
 * number of leaves, keeping their order: the first branches go right.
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
 * Curve from the bottom of the root (0, top) to a branch's pill (x, y): it
 * leaves the root straight down and reaches the branch level, with no
 * corners.
 */
const drop = (top: number, x: number, y: number) =>
  `M0,${top}C0,${y},${x / 2},${y},${x},${y}`;

/**
 * Lays out the root, its children (the branches) and theirs (the leaves),
 * in the map's own units with the root centred on x = 0. Deeper levels are
 * not drawn.
 */
export function hierarchyLayout(
  data: TreeNode,
  { fontSize: fs, wrapWidth, measure }: HierarchyLayoutOptions,
): { top?: Placed; groups: Group[]; bounds: Bounds } {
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
  const top: Placed = {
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

  const labels = branches.map((b) => wrap(b.name));
  const widths = labels.map(
    (lines) =>
      Math.max(...lines.map((l) => measure(l, fs, "branch"))) + 2 * pad.pill,
  );
  const heights = labels.map((lines) => fs * (0.6 + 1.2 * lines.length));
  const leafWidths = branches.map((b) =>
    Math.max(0, ...(b.children ?? []).map((c) => measure(c.name, fs, "leaf"))),
  );

  // D3's tidy tree sets the vertical positions: leaves one row apart, and
  // each branch centred on its leaves.
  type Slot = { children?: Slot[] };
  const layout = tree<Slot>()
    .nodeSize([row, 1])
    .separation((a, b) => (a.parent === b.parent ? 1 : 1 + branchGap));

  const split = splitIndex(
    branches.map((b) => Math.max(1, b.children?.length ?? 0)),
  );
  const all = branches.map((_, i) => i);
  const sides = [
    { side: 1 as const, parts: all.slice(0, split) },
    { side: -1 as const, parts: all.slice(split) },
  ];

  const extent = { 1: 0, [-1]: 0 } as Record<1 | -1, number>;
  let bottom = 0;
  for (const { side, parts } of sides) {
    if (parts.length === 0) continue;
    // Each side's columns are only as wide as that side's longest labels.
    const maxBranch = Math.max(...parts.map((i) => widths[i]));
    const maxLeaf = Math.max(...parts.map((i) => leafWidths[i]));
    const branchX = pad.gap + maxBranch / 2;
    const leafX = branchX + maxBranch / 2 + pad.gap;
    const outer = leafX + pad.dot + maxLeaf + pad.edge;
    extent[side] = outer;

    const tree = layout(
      hierarchy<Slot>({
        children: parts.map((i) => ({
          children: (branches[i].children ?? []).map(() => ({})),
        })),
      }),
    );
    const branchNodes = tree.children ?? [];
    // Both sides start at the top (y = 0).
    const shift = -Math.min(
      ...branchNodes.map((b, k) =>
        Math.min(
          (b.children?.[0]?.x ?? b.x) - row / 2,
          b.x - heights[parts[k]] / 2,
        ),
      ),
    );

    branchNodes.forEach((b, k) => {
      const i = parts[k];
      const branch = branches[i];
      const y = b.x + shift;
      const x = side * branchX;
      const key = `branch:${data.name}/${branch.name}`;
      const members: Placed[] = [];
      members.push({
        key,
        kind: "branch",
        node: branch,
        side,
        x,
        y,
        lines: stack(labels[i], fs),
        width: widths[i],
        height: heights[i],
        fontSize: fs,
        path: drop(rootBottom, side * (branchX - widths[i] / 2), y),
      });
      (b.children ?? []).forEach((l, j) => {
        const leaf = branch.children![j];
        const leafY = l.x + shift;
        members.push({
          key: `leaf:${data.name}/${branch.name}/${leaf.name}`,
          kind: "leaf",
          node: leaf,
          side,
          x: side * leafX,
          y: leafY,
          lines: stack([leaf.name], fs),
          width: 0,
          height: 0,
          fontSize: fs,
          path: curve(
            [side * (branchX + widths[i] / 2), y],
            [side * (leafX - pad.dot / 2), leafY],
          ),
        });
      });
      // The box around the branch and its leaves.
      const leaves = members.slice(1);
      const boxTop =
        Math.min((leaves[0]?.y ?? y) - row / 2, y - heights[i] / 2) - pad.box;
      const boxBottom =
        Math.max((leaves.at(-1)?.y ?? y) + row / 2, y + heights[i] / 2) +
        pad.box;
      const inner = branchX - widths[i] / 2 - pad.box;
      groups.push({
        key,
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
    });
  }

  return {
    top,
    groups,
    bounds: {
      left: Math.max(extent[-1], rootWidth / 2),
      right: Math.max(extent[1], rootWidth / 2),
      top: rootY - top.height / 2,
      bottom,
    },
  };
}
