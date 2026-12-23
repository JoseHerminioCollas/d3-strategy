// Shared test data for the tree and graph charts.
import type { Graph, TreeNode } from "@charts/core/shapes";

/** A root with three groups: 2, 2 and 1 leaves. */
export const tree: TreeNode = {
  name: "Root",
  children: [
    { name: "Alpha", children: [{ name: "a1" }, { name: "a2" }] },
    { name: "Beta", children: [{ name: "b1" }, { name: "b2" }] },
    { name: "Gamma", children: [{ name: "c1" }] },
  ],
};

/** The same nodes, with descriptions: nothing a chart draws changes. */
export const changedTree: TreeNode = {
  ...tree,
  children: tree.children!.map((g) => ({
    ...g,
    description: `About ${g.name}`,
  })),
};

/** The empty tree, as the hierarchy map's tests use it. */
export const emptyTree: TreeNode = { name: "" };

export const graph: Graph = {
  nodes: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
  links: [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
    { source: "c", target: "d" },
  ],
};

/** The same nodes, linked differently. */
export const changedGraph: Graph = {
  ...graph,
  links: [{ source: "b", target: "d" }],
};

export const emptyGraph: Graph = { nodes: [], links: [] };

/** The translate(x,y) of an element's transform, as numbers. */
export const translateOf = (el: Element) =>
  /translate\(([-\d.e]+),\s*([-\d.e]+)\)/
    .exec(el.getAttribute("transform") ?? "")!
    .slice(1)
    .map(Number);
