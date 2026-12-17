// src/charts/treeParts.ts
// Small pieces the tree and graph charts share: a node's key, the color of
// its top-level group, and an estimate of how wide a label is.
import * as d3 from "d3";
import type { TreeNode } from "./shapes";

/** The number of category colors in the CSS palette (`--chart-slice-1..12`). */
export const paletteSize = 12;

/**
 * An estimate of a character's width in the chart's 10px label text, used
 * to decide what fits without measuring the page.
 */
export const charWidth = 6;

/** The estimated width of a label. */
export const textWidth = (text: string) => text.length * charWidth;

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

/**
 * The palette color, 1 to paletteSize, of the top-level group a node is
 * in: each child of the root and everything under it share one color. The
 * root itself has none.
 */
export function groupColor(node: d3.HierarchyNode<TreeNode>): number | null {
  if (!node.parent) return null;
  const path = node.ancestors();
  const top = path[path.length - 2];
  return (top.parent!.children!.indexOf(top) % paletteSize) + 1;
}

/** A node's name and the number of leaves under it, as hover text. */
export const nodeTitle = (node: d3.HierarchyNode<TreeNode>) =>
  node.children
    ? `${node.data.name} (${node.value ?? node.leaves().length})`
    : node.data.name;
