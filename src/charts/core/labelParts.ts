// src/charts/core/labelParts.ts
// Small pieces charts of several shapes share: the size of label text and
// the estimates worked out from it (a label's width, a line's height, room
// for a date on an axis), a node's key and title, the color of its
// top-level group, a series' color, labels moved apart, a key of colored
// names, and a unit after a value.
import * as d3 from "d3";
import type { TreeNode } from "./shapes";

/**
 * A unit after a value: after a space when it is a word ("84 years"),
 * straight after when it is a sign ("92%"). Takes anything with an
 * optional `unit`, such as a records field or geo data.
 */
export const withUnit = ({ unit }: { unit?: string }) =>
  !unit ? "" : /^\p{L}/u.test(unit) ? ` ${unit}` : unit;

/** The number of category colors in the CSS palette (`--chart-slice-1..12`). */
export const paletteSize = 12;

/*
 * The sizes of label text, in px, at its three levels. They must match
 * `--chart-tick-size`, `--chart-value-size` and `--chart-name-size` in
 * chart.css: charts work out from them what fits without measuring the
 * page, so a change to one is a change to both.
 */
/** Tick numbers on axes and scales. */
export const tickSize = 10;
/** Values written on marks: bar values, box plot values, heatmap values. */
export const valueSize = 11;
/** Names (of nodes, series, rows, months), axis titles, keys. */
export const nameSize = 12;

/**
 * Names that shrink to fit are never written smaller than this, in px: 7
 * at the usual sizes, worked out from the tick size, the smallest text.
 */
export const minTextSize = (tickSize * 7) / 10;

/** The estimated width of a label written at `size`. */
export const textWidthAt = (text: string, size: number) =>
  (text.length * size * 3) / 5;

/**
 * The estimated width of a name. It takes the text only, so it can be
 * passed to `d3.max` and `map`, which would pass an index as a size.
 */
export const textWidth = (text: string) => textWidthAt(text, nameSize);

/**
 * One line of label text written at `size`, with a little room: lines of
 * a title, names in a column. A name by default.
 */
export const lineHeight = (size = nameSize) => (size * 11) / 10;

/** The least room, in pixels, for one date label on the x axis. */
export const dateTickSpacing = tickSize * 7;

/** The least room, in pixels, for one number on an x axis: about five digits. */
export const xTickSpacing = tickSize * 5;

/** The least room, in pixels, for one number on a y axis: about three lines. */
export const yTickSpacing = tickSize * 3;

/**
 * How many ticks to ask D3 for along an axis: one per `spacing` pixels of
 * its length, and never fewer than 2. Takes the length, or a scale to
 * measure its range.
 */
export function tickCount(
  along: number | { range(): number[] },
  spacing: number,
) {
  const range = typeof along === "number" ? [0, along] : along.range();
  const length = Math.abs(range[range.length - 1] - range[0]);
  return Math.max(2, Math.floor(length / spacing));
}

/**
 * The tree as a d3 hierarchy, each leaf counted as 1, so a node's value is
 * the number of leaves under it. A root with no name and no children is
 * no tree at all, and gives null.
 */
export function toHierarchy(tree: TreeNode) {
  if (!tree.name && !tree.children?.length) return null;
  return d3.hierarchy(tree).count();
}

/**
 * A node's key: the names on the path from the root, so a node keeps its
 * element while the tree around it changes.
 */
export const nodeKey = (node: d3.HierarchyNode<TreeNode>) =>
  node
    .ancestors()
    .reverse()
    .map((n) => n.data.name)
    .join("/");

/** A node holding more than this share of the leaves is split into groups. */
const dominantShare = 0.75;

/** Each tree's group depth, worked out once per tree. */
const groupDepths = new WeakMap<d3.HierarchyNode<TreeNode>, number>();

/**
 * The level whose nodes are the color groups: the shallowest one where no
 * node holds nearly all the leaves (dominantShare). In most trees that is
 * the root's children; in one where a single child holds nearly everything,
 * such as Eukaryotes in a tree of life, it is a level further down.
 */
function groupDepth(root: d3.HierarchyNode<TreeNode>): number {
  let depth = groupDepths.get(root);
  if (depth === undefined) {
    const total = root.leaves().length;
    const nodes = root.descendants();
    depth = 1;
    while (
      nodes.some(
        (n) =>
          n.depth === depth &&
          n.children &&
          n.leaves().length > total * dominantShare,
      )
    ) {
      depth++;
    }
    groupDepths.set(root, depth);
  }
  return depth;
}

/**
 * The palette color, 1 to paletteSize, of the group a node is in: each
 * node at the group depth (see groupDepth) and everything under it share
 * one color, as does each leaf above that depth. The nodes above the
 * groups, the root among them, have none.
 */
export function groupColor(node: d3.HierarchyNode<TreeNode>): number | null {
  const path = node.ancestors();
  const root = path[path.length - 1];
  const depth = groupDepth(root);
  const group = path.find((n) => n.depth <= depth)!;
  if (group.depth < depth && group.children) return null;
  const groups = root
    .descendants()
    .filter((n) => n.depth === depth || (n.depth < depth && !n.children));
  return (groups.indexOf(group) % paletteSize) + 1;
}

/** A node's name and the number of leaves under it, as hover text. */
export const nodeTitle = (node: d3.HierarchyNode<TreeNode>) =>
  node.children
    ? `${node.data.name} (${node.value ?? node.leaves().length})`
    : node.data.name;

/** The number of series colors in the CSS palette (`--chart-series-1..10`). */
export const seriesColors = 10;

/** The palette index (`data-series`) of the series at position `i`. */
export const seriesColor = (i: number) => (i % seriesColors) + 1;

/**
 * Moves the items' y apart, in place, so that no two are closer than
 * `step`, and all stay between `top` and `bottom`: sorted, pushed down,
 * then pulled back up from the bottom.
 */
export function spreadApart<T extends { y: number }>(
  items: T[],
  top: number,
  bottom: number,
  step: number,
): T[] {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) {
    items[i].y = Math.max(items[i].y, items[i - 1].y + step);
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const limit = i === items.length - 1 ? bottom : items[i + 1].y - step;
    items[i].y = Math.max(top, Math.min(items[i].y, limit));
  }
  return items;
}

/** The side of a key's color square. */
const swatch = 10;
/** Space after a square, and between two entries. */
const swatchGap = 4;
const entryGap = 12;
/** The height of a line of the key. */
export const keyLine = (nameSize * 7) / 5;

type KeyEntry = { name: string; color: number; x: number; y: number };

/**
 * A key above the plot: a color square and each name, in its series
 * color (`seriesColor`) by position, left to right, starting a new line where the next would not fit between x0
 * and x1. Returns the key's height. `enter` is called on new entries, to
 * fade them in.
 */
export function drawKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  names: string[],
  [x0, x1]: [number, number],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  enter: (s: d3.Selection<SVGGElement, KeyEntry, any, any>) => void,
): number {
  const entries: KeyEntry[] = [];
  let x = x0;
  let line = 0;
  names.forEach((name, i) => {
    const w = swatch + swatchGap + textWidth(name);
    if (x > x0 && x + w > x1) {
      x = x0;
      line += 1;
    }
    entries.push({ name, color: seriesColor(i), x, y: line * keyLine });
    x += w + entryGap;
  });
  g.selectAll<SVGGElement, KeyEntry>("g.key-entry")
    .data(entries, (e) => e.name)
    .join((e) => {
      const entry = e.append("g").attr("class", "key-entry");
      entry
        .append("rect")
        .attr("width", swatch)
        .attr("height", swatch)
        .attr("y", -swatch / 2);
      entry
        .append("text")
        .attr("x", swatch + swatchGap)
        .attr("dy", "0.35em");
      entry.call(enter);
      return entry;
    })
    .attr("data-series", (e) => e.color)
    .attr("transform", (e) => `translate(${e.x},${e.y})`)
    .select("text")
    .text((e) => e.name);
  return entries.length ? (line + 1) * keyLine : 0;
}

/** The number of shading levels in the CSS palette (`--chart-level-1..5`). */
export const levelCount = 5;
/** The side of a level key's square, and the space either side of its words. */
const levelSwatch = 10;
const levelGap = 4;
/** The room, down, a level key takes. */
export const levelKeyRoom = keyLine;

/**
 * The width of the key `drawLevelKey` draws for these words.
 */
export const levelKeyWidth = ([low, high]: [string, string]) =>
  textWidthAt(low, tickSize) +
  textWidthAt(high, tickSize) +
  2 * levelGap +
  levelCount * levelSwatch;

/**
 * A key to the five shading levels: a square per level, light to dark,
 * between the words for what the lightest and the darkest stand for, such
 * as the smallest and largest values. Drawn in `g` from x 0, its middle on
 * y 0; the squares take their colors from CSS by `data-level`, like the
 * marks. Returns its width (`levelKeyWidth`).
 */
export function drawLevelKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  [low, high]: [string, string],
): number {
  const lowEnd = textWidthAt(low, tickSize) + levelGap;
  const squares = levelCount * levelSwatch;
  g.attr("class", "level-key");
  g.selectAll<SVGRectElement, number>("rect")
    .data(d3.range(1, levelCount + 1))
    .join("rect")
    .attr("data-level", (n) => n)
    .attr("x", (n) => lowEnd + (n - 1) * levelSwatch)
    .attr("y", -levelSwatch / 2)
    .attr("width", levelSwatch)
    .attr("height", levelSwatch);
  // The words are written against the squares, so the room left by an
  // estimate wider than the text is at the key's ends, not inside it.
  g.selectAll<SVGTextElement, [string, number, string]>("text")
    .data<[string, number, string]>([
      [low, lowEnd - levelGap, "end"],
      [high, lowEnd + squares + levelGap, "start"],
    ])
    .join("text")
    .attr("x", (t) => t[1])
    .attr("text-anchor", (t) => t[2])
    .attr("dy", "0.35em")
    .text((t) => t[0]);
  return levelKeyWidth([low, high]);
}

/** One square of a key to a few levels: its level, and what it stands for. */
export type LevelStep = { level: number; text: string };

/** The width of the key `drawStepKey` draws for these steps. */
export const stepKeyWidth = (steps: LevelStep[]) =>
  d3.sum(
    steps,
    (st) => levelSwatch + levelGap + textWidthAt(st.text, tickSize),
  ) +
  Math.max(0, steps.length - 1) * 2 * levelGap;

/**
 * A key to the few levels a chart uses, when they are fewer than five: a
 * square per step in its level's color, each with what it stands for
 * after it, such as the counts 1 and 2. Drawn in `g` from x 0, its middle
 * on y 0, like drawLevelKey, whose place it can take. Returns its width
 * (`stepKeyWidth`).
 */
export function drawStepKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  steps: LevelStep[],
): number {
  const xs: number[] = [];
  let x = 0;
  for (const st of steps) {
    xs.push(x);
    x += levelSwatch + levelGap + textWidthAt(st.text, tickSize) + 2 * levelGap;
  }
  g.attr("class", "level-key");
  g.selectAll<SVGRectElement, LevelStep>("rect")
    .data(steps)
    .join("rect")
    .attr("data-level", (st) => st.level)
    .attr("x", (_, i) => xs[i])
    .attr("y", -levelSwatch / 2)
    .attr("width", levelSwatch)
    .attr("height", levelSwatch);
  g.selectAll<SVGTextElement, LevelStep>("text")
    .data(steps)
    .join("text")
    .attr("x", (_, i) => xs[i] + levelSwatch + levelGap)
    .attr("text-anchor", "start")
    .attr("dy", "0.35em")
    .text((st) => st.text);
  return stepKeyWidth(steps);
}
