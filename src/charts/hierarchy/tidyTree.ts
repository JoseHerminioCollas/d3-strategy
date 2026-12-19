// src/charts/hierarchy/tidyTree.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { TreeNode } from "@charts/shapes";
import { nodeKey, nodeTitle, textWidth, toHierarchy } from "@charts/labelParts";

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

/**
 * A tree drawn left to right: the root on the left, each level of children
 * a column further right, joined by curved links. A parent's name is
 * written left of its dot, a leaf's to the right. Room for the longest
 * names is kept at both ends. With `layout: "cluster"` it is a dendrogram.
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
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    const tree = toHierarchy(data);
    // Room for the root's name on the left and the longest leaf name on
    // the right.
    const left = tree ? textWidth(tree.data.name) + nameGap + dotRadius : 0;
    const right = tree
      ? (d3.max(tree.leaves(), (n) => textWidth(n.data.name)) ?? 0) +
        nameGap +
        dotRadius
      : 0;
    const across = Math.max(0, size.width - 2 * margin - left - right);
    const down = Math.max(0, size.height - 2 * margin);
    const placed = tree
      ? (opts.layout === "cluster"
          ? d3.cluster<TreeNode>()
          : d3.tree<TreeNode>()
        ).size([down, across])(tree)
      : null;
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
