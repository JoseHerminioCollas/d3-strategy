// src/charts/hierarchy/treemap.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import type { TreeNode } from "@charts/core/shapes";
import {
  groupColor,
  nameSize,
  nodeKey,
  nodeTitle,
  textWidthAt,
  minTextSize,
  toHierarchy,
} from "@charts/core/labelParts";
import { firstFit } from "@charts/core/labels";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";

type Cell = d3.HierarchyRectangularNode<TreeNode>;

/** Space inside a box before its name starts. */
const inset = 3;

/**
 * The least height a box needs for a name at `size` to be written: the
 * inset above it, and its letters, the tails of g and y included.
 */
const nameHeight = (size: number) => inset + (size * 6) / 5;

/**
 * Room at the top of a parent's box for its name, at the name size: whole
 * pixels, as the boxes are rounded to them.
 */
const nameRoom = Math.ceil(nameHeight(nameSize));

/**
 * A name that doesn't fit at the name size is tried smaller, down to this
 * (the smallest text), before it is hidden: a small name is better than
 * none.
 */
const minFitSize = minTextSize;

/**
 * Every node as a box inside its parent's box, each leaf's area the same,
 * so a box's size is the number of leaves in it. Leaves are filled in the
 * color of their top-level group; parents are outlined, their name in a
 * strip along the top. A name is written only where it fits, upward along
 * the side of a leaf too narrow for it but tall enough, smaller down to
 * minFitSize if it must; every box has its name as hover text.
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
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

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
        return g.call(fade);
      })
      .classed("leaf", (c) => !c.children)
      .attr("data-color", groupColor);
    groups.select("title").text(nodeTitle);
    // A name is written across the top of its box when it fits there; a
    // leaf too narrow for it but tall enough has it written upward along
    // its left side instead.
    const across = (c: Cell, size: number) =>
      textWidthAt(c.data.name, size) + 2 * inset <= boxWidth(c) &&
      nameHeight(size) <= (c.children ? nameRoom : boxHeight(c));
    const upward = (c: Cell, size: number) =>
      !c.children &&
      textWidthAt(c.data.name, size) + 2 * inset <= boxHeight(c) &&
      nameHeight(size) <= boxWidth(c);
    // Each name the first way it fits, at the name size or smaller
    // (labels.ts).
    const fits = new Map(
      shown.map((c) => [
        c,
        firstFit(nameSize, minFitSize, (s) =>
          across(c, s) ? "across" : upward(c, s) ? "upward" : null,
        ),
      ]),
    );
    const how = (c: Cell) => fits.get(c)?.fit ?? null;
    const isUpward = (c: Cell) => how(c) === "upward";
    groups
      .select("text")
      .text((c) => c.data.name)
      .attr("display", (c) => (how(c) ? null : "none"))
      .style("font-size", (c) => {
        const size = fits.get(c)?.size;
        return size !== undefined && size < nameSize ? `${size}px` : null;
      })
      .attr("text-anchor", (c) => (isUpward(c) ? "end" : null))
      .attr("transform", (c) => (isUpward(c) ? "rotate(-90)" : null))
      // Turned a quarter, the text's x runs up the box and y across it.
      .attr("x", (c) => (isUpward(c) ? -inset : inset))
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
    root.selectAll("*").interrupt().interrupt(fadeName);
    layout();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default treemap;
