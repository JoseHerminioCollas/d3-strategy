// src/charts/hierarchy/tidyTree.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { TreeNode } from "@charts/shapes";
import {
  minTextSize,
  nameSize,
  nodeKey,
  nodeTitle,
  textWidthAt,
  toHierarchy,
} from "@charts/labelParts";
import { animator } from "@charts/motion";

type TidyTreeOptions = ChartOptions & {
  /**
   * "tree" places each parent level with its children (a tidy tree);
   * "cluster" puts every leaf in the last column (a dendrogram).
   */
  layout: "tree" | "cluster";
};

type Node = d3.HierarchyPointNode<TreeNode>;
type Link = d3.HierarchyPointLink<TreeNode>;

/** Radius of a node's dot. */
const dotRadius = 3;

/** Space between a dot and its name. */
const nameGap = 5;

/** Names are at most this share of the space between two nodes in a column. */
const nameFill = 0.9;

/**
 * A tree drawn left to right: the root on the left, each level of children
 * a column further right, joined by curved links. A parent's name is
 * written left of its dot, a leaf's to the right. Room for the longest
 * names is kept at both ends. Names shrink, to no less than minTextSize,
 * when the nodes in a column are too close for them. A parent's name may
 * cross the links to its left; its halo keeps it readable. With
 * `layout: "cluster"` it is a dendrogram.
 */
const tidyTree: ChartFactory<TreeNode, TidyTreeOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const links = plot.append("g").attr("class", "tree-links");
  const nodes = plot.append("g").attr("class", "tree-nodes");

  let size: ChartSize = { width, height };
  let opts: TidyTreeOptions = initial;
  let current: TreeNode = { name: "" };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: TidyTreeOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: TreeNode, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);

    const tree = toHierarchy(data);
    const down = Math.max(0, size.height - 2 * margin);
    const lay =
      opts.layout === "cluster" ? d3.cluster<TreeNode>() : d3.tree<TreeNode>();
    const room = dotRadius + nameGap;
    // The name size: the nodes' places down the page don't depend on the
    // width, so a first layout finds the closest two in a column.
    const closest = tree
      ? (d3.min(
          d3
            .group(lay.size([down, 1])(tree).descendants(), (n) => n.depth)
            .values(),
          (column) =>
            d3.min(
              d3.pairs(column.map((n) => n.x).sort(d3.ascending)),
              ([a, b]) => b - a,
            ),
        ) ?? Infinity)
      : Infinity;
    const fontSize = Math.max(
      minTextSize,
      Math.min(nameSize, closest * nameFill),
    );
    // Room at that size for the root's name on the left and the longest
    // leaf name on the right.
    const width = (n: d3.HierarchyNode<TreeNode>) =>
      textWidthAt(n.data.name, fontSize);
    const left = tree ? width(tree) + room : 0;
    const right = tree ? (d3.max(tree.leaves(), width) ?? 0) + room : 0;
    const across = Math.max(0, size.width - 2 * margin - left - right);
    const placed: Node | null = tree ? lay.size([down, across])(tree) : null;
    plot.attr("transform", `translate(${margin + left},${margin})`);

    // d3 lays trees out top to bottom; x across the page is its y.
    const at = (n: Node) => `translate(${n.y},${n.x})`;
    const curve = d3
      .linkHorizontal<Link, Node>()
      .x((n) => n.y)
      .y((n) => n.x);

    const paths = links
      .selectAll<SVGPathElement, Link>("path")
      .data(placed?.links() ?? [], (l) => nodeKey(l.target))
      .join((enter) =>
        enter.append("path").attr("class", "tree-link").attr("d", curve),
      );
    animate(paths).attr("d", curve);

    const groups = nodes
      .selectAll<SVGGElement, Node>("g.tree-node")
      .data(placed?.descendants() ?? [], nodeKey)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "tree-node")
          .attr("transform", at);
        g.append("title");
        g.append("circle").attr("r", dotRadius);
        g.append("text").attr("dy", "0.35em");
        return g;
      })
      .classed("leaf", (n) => !n.children);
    groups.select("title").text(nodeTitle);
    groups
      .select("text")
      .text((n) => n.data.name)
      .style("font-size", `${fontSize}px`)
      .attr("x", (n) => (n.children ? -1 : 1) * (dotRadius + nameGap))
      .attr("text-anchor", (n) => (n.children ? "end" : "start"));
    animate(groups).attr("transform", at);
  }

  function update(data: TreeNode, options?: TidyTreeOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      layout();
    }
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt();
    layout();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt();
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default tidyTree;
