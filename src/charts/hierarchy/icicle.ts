// src/charts/hierarchy/icicle.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { TreeNode } from "@charts/shapes";
import {
  groupColor,
  nodeKey,
  nodeTitle,
  textWidth,
  toHierarchy,
} from "@charts/labelParts";

type Part = d3.HierarchyRectangularNode<TreeNode>;

/** Space inside a box before its name starts. */
const inset = 4;

/** The least height a box needs for its name to be written. */
const minNameHeight = 12;

/** Space between neighboring boxes. */
const gap = 1;

/**
 * The tree as columns of boxes: the root a column on the left, each level
 * a column further right, each node a box as tall as its leaves, every
 * leaf the same height. Boxes take the color of their top-level group. A
 * name is written where it fits; every box has its name as hover text.
 */
const icicle: ChartFactory<TreeNode> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const boxes = svg.append("g").attr("class", "icicle");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: TreeNode = { name: "" };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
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
    // d3 partitions top to bottom; here depth runs left to right, so its
    // x is down the page and its y across.
    const placed = tree
      ? d3
          .partition<TreeNode>()
          .size([
            Math.max(0, size.height - 2 * margin),
            Math.max(0, size.width - 2 * margin),
          ])(tree)
      : null;
    const parts = placed?.descendants() ?? [];

    const at = (p: Part) => `translate(${p.y0 + margin},${p.x0 + margin})`;
    const across = (p: Part) => Math.max(0, p.y1 - p.y0 - gap);
    const down = (p: Part) => Math.max(0, p.x1 - p.x0 - gap);

    const groups = boxes
      .selectAll<SVGGElement, Part>("g.icicle-node")
      .data(parts, nodeKey)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "icicle-node")
          .attr("transform", at);
        g.append("title");
        g.append("rect");
        g.append("text").attr("x", inset).attr("dy", "0.35em");
        return g;
      })
      .attr("data-color", groupColor);
    groups.select("title").text(nodeTitle);
    groups
      .select("text")
      .text((p) => p.data.name)
      .attr("display", (p) =>
        textWidth(p.data.name) + 2 * inset <= across(p) &&
        minNameHeight <= down(p)
          ? null
          : "none",
      );
    animate(groups).attr("transform", at);
    animate(groups.select("rect")).attr("width", across).attr("height", down);
    animate(groups.select("text")).attr("y", (p) => down(p) / 2);
  }

  function update(data: TreeNode, options?: ChartOptions) {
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

export default icicle;
