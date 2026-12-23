// src/charts/hierarchy/icicle.ts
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
  minTextSize,
  toHierarchy,
} from "@charts/core/labelParts";
import { firstFit, wrapWords } from "@charts/core/labels";
import { animator } from "@charts/core/motion";

type Part = d3.HierarchyRectangularNode<TreeNode>;

/** Space inside a box before its name starts. */
const inset = 4;

/** The least height a box needs for a name at `size` to be written. */
const nameHeight = (size: number) => (size * 6) / 5;

/**
 * A name that doesn't fit at the name size is tried smaller, down to this
 * (the smallest text), before it is hidden: a small name is better than
 * none.
 */
const minFitSize = minTextSize;

/** Space between neighboring boxes. */
const gap = 1;

/**
 * The tree as columns of boxes: the root a column on the left, each level
 * a column further right, each node a box as tall as its leaves, every
 * leaf the same height. Boxes take the color of their top-level group. A
 * name is written where it fits, over lines if need be, upward in a box
 * too narrow for it, smaller down to minFitSize if it must; every box has
 * its name as hover text.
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
    const animate = animator(animated, duration);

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
    // Each name at the name size, or smaller if it must: across its box,
    // wrapped over as many lines as the box is tall for, or else upward
    // in a box taller than it is wide (labels.ts).
    type Fit = { lines: string[]; upward: boolean };
    const linesIn = (name: string, long: number, deep: number, s: number) => {
      const lines = wrapWords(name, long - 2 * inset, s);
      return lines && lines.length * nameHeight(s) <= deep ? lines : null;
    };
    const fits = new Map(
      parts.map((p) => [
        p,
        firstFit(nameSize, minFitSize, (s): Fit | null => {
          const flat = linesIn(p.data.name, across(p), down(p), s);
          if (flat) return { lines: flat, upward: false };
          const up = linesIn(p.data.name, down(p), across(p), s);
          return up ? { lines: up, upward: true } : null;
        }),
      ]),
    );
    const upward = (p: Part) => fits.get(p)?.fit.upward ?? false;
    groups
      .select("text")
      .attr("dy", null)
      .attr("display", (p) => (fits.get(p) ? null : "none"))
      .style("font-size", (p) => {
        const size = fits.get(p)?.size;
        return size !== undefined && size < nameSize ? `${size}px` : null;
      })
      // An upward name is turned about the middle of its box.
      .attr("text-anchor", (p) => (upward(p) ? "middle" : null))
      .attr("transform", (p) =>
        upward(p)
          ? `translate(${across(p) / 2},${down(p) / 2}) rotate(-90)`
          : null,
      )
      .each(function (p) {
        // The lines are stacked about the middle of the box.
        const lines = fits.get(p)?.fit.lines ?? [p.data.name];
        d3.select(this)
          .selectAll("tspan")
          .data(lines)
          .join("tspan")
          .attr("x", upward(p) ? 0 : inset)
          .attr("dy", (_, i) =>
            i === 0 ? `${0.35 - ((lines.length - 1) * 1.2) / 2}em` : "1.2em",
          )
          .text((line) => line);
      });
    animate(groups).attr("transform", at);
    animate(groups.select("rect")).attr("width", across).attr("height", down);
    animate(groups.select("text")).attr("y", (p) =>
      upward(p) ? 0 : down(p) / 2,
    );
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
