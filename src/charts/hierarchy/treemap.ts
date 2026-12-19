// src/charts/hierarchy/treemap.ts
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

type Cell = d3.HierarchyRectangularNode<TreeNode>;

/** Room at the top of a parent's box for its name. */
const nameRoom = 14;

/** Space inside a box before its name starts. */
const inset = 3;

/** The least height a box needs for its name to be written. */
const minNameHeight = 12;

/**
 * Every node as a box inside its parent's box, each leaf's area the same,
 * so a box's size is the number of leaves in it. Leaves are filled in the
 * color of their top-level group; parents are outlined, their name in a
 * strip along the top. A name is written only where it fits, upward along
 * the side of a leaf too narrow for it but tall enough; every box has its
 * name as hover text.
 */
const treemap: ChartFactory<TreeNode> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const cells = svg.append("g").attr("class", "cells");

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
    const placed = tree
      ? d3
          .treemap<TreeNode>()
          .size([
            Math.max(0, size.width - 2 * margin),
            Math.max(0, size.height - 2 * margin),
          ])
          // paddingOuter sets every side, so the top comes after it.
          .paddingOuter(2)
          .paddingTop((n) => (n.parent ? nameRoom : 2))
          .paddingInner(2)
          .round(true)(tree)
      : null;
    // The root's box is the whole chart; only the nodes below it are drawn.
    const shown = placed?.descendants().slice(1) ?? [];

    const at = (c: Cell) => `translate(${c.x0 + margin},${c.y0 + margin})`;
    const boxWidth = (c: Cell) => Math.max(0, c.x1 - c.x0);
    const boxHeight = (c: Cell) => Math.max(0, c.y1 - c.y0);

    const groups = cells
      .selectAll<SVGGElement, Cell>("g.cell")
      .data(shown, nodeKey)
      .join((enter) => {
        const g = enter.append("g").attr("class", "cell").attr("transform", at);
        g.append("title");
        g.append("rect");
        g.append("text").attr("dy", "0.9em");
        return g;
      })
      .classed("leaf", (c) => !c.children)
      .attr("data-color", groupColor);
    groups.select("title").text(nodeTitle);
    // A name is written across the top of its box when it fits there; a
    // leaf too narrow for it but tall enough has it written upward along
    // its left side instead.
    const across = (c: Cell) =>
      textWidth(c.data.name) + 2 * inset <= boxWidth(c) &&
      minNameHeight <= (c.children ? nameRoom : boxHeight(c));
    const upward = (c: Cell) =>
      !c.children &&
      !across(c) &&
      textWidth(c.data.name) + 2 * inset <= boxHeight(c) &&
      minNameHeight <= boxWidth(c);
    groups
      .select("text")
      .text((c) => c.data.name)
      .attr("display", (c) => (across(c) || upward(c) ? null : "none"))
      .attr("text-anchor", (c) => (upward(c) ? "end" : null))
      .attr("transform", (c) => (upward(c) ? "rotate(-90)" : null))
      // Turned a quarter, the text's x runs up the box and y across it.
      .attr("x", (c) => (upward(c) ? -inset : inset))
      .attr("y", inset);
    animate(groups).attr("transform", at);
    animate(groups.select("rect"))
      .attr("width", boxWidth)
      .attr("height", boxHeight);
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

export default treemap;
