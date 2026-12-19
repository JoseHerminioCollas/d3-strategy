// src/charts/hierarchy/radialTree.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { TreeNode } from "@charts/shapes";
import { nodeKey, nodeTitle, textWidth, toHierarchy } from "@charts/labelParts";

type Node = d3.HierarchyPointNode<TreeNode>;
type Link = d3.HierarchyPointLink<TreeNode>;

/** Radius of a node's dot. */
const dotRadius = 3;

/** Space between a dot and its name. */
const nameGap = 5;

/**
 * How the rings are spaced: a level's distance out is its share of the
 * depth to this power. Below 1, the inner rings move outward, so the
 * middle, where parents' names are written, has more room.
 */
const ringPower = 0.5;

/** The names' size, in px, when there is room for it. */
const nameSize = 10;

/** Names are never written smaller than this, in px. */
const minNameSize = 7;

/** The tree keeps at least this share of the room from middle to edge. */
const minTreeShare = 0.5;

/** In a wide or tall box the tree is an ellipse, at most this stretched. */
const maxStretch = 1.6;

/** A placed name's box: left, top, right, bottom. */
type Box = [number, number, number, number];

const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * A tree drawn in a circle, or in an ellipse in a wide or tall box: the
 * root in the middle, each level of children a ring further out (the inner
 * rings spread outward, to give parents' names room), joined by curved
 * links. The leaves are spaced evenly round the circle, whatever their
 * depth, and the rings are as large as the leaves and their names allow. A leaf's name points away from the middle, turned so it never
 * reads upside down; room for the longest is kept round the edge, and in a
 * small box the leaves' names are written smaller so the tree keeps its
 * share of the box. A parent's name lies flat above its dot, with a halo so
 * it reads over the links, or below it if there is no room above; one that
 * would overlap another name is written smaller, or, if it still does not
 * fit, left to its hover text. New links and nodes, all of them on
 * load, fade in.
 */
const radialTree: ChartFactory<TreeNode> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const links = plot.append("g").attr("class", "tree-links");
  const nodes = plot.append("g").attr("class", "tree-nodes");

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
    plot.attr("transform", `translate(${size.width / 2},${size.height / 2})`);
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
    // New links and nodes, all of them on load, fade in. The fade is a
    // transition of its own name, so the move above doesn't cancel it.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fadeIn = (s: d3.Selection<any, any, any, any>) => {
      if (!animated || duration <= 0) return;
      s.attr("opacity", 0)
        .transition("fade")
        .duration(duration)
        .attr("opacity", 1);
    };

    const tree = toHierarchy(data);
    const longest = tree
      ? (d3.max(tree.leaves(), (n) => textWidth(n.data.name)) ?? 0)
      : 0;
    // Leaves' names shrink, to no less than minNameSize, until the tree has
    // its share of the room from the middle to the nearer edge.
    const half = Math.min(size.width, size.height) / 2;
    const leafSize = Math.max(
      minNameSize,
      Math.min(
        nameSize,
        longest
          ? (nameSize * (minTreeShare * half - margin - nameGap)) / longest
          : nameSize,
      ),
    );
    // Angles in radians from the top, clockwise: the leaves evenly spaced
    // round the circle, siblings closer than cousins, and each parent
    // midway between its children. Distances out, from 0 to 1, go by depth.
    const placed = tree
      ? d3
          .cluster<TreeNode>()
          .size([2 * Math.PI, 1])
          .separation((a, b) => (a.parent === b.parent ? 1 : 2))(tree)
      : null;
    const deepest = placed?.height || 1;
    placed?.each((n) => {
      n.y = (n.depth / deepest) ** ringPower;
    });

    // The largest ellipse that keeps every leaf and its name in the box:
    // each leaf, with its name beyond it, limits the width by how far it
    // reaches sideways and the height by how far it reaches up or down.
    let fitX = Infinity;
    let fitY = Infinity;
    for (const n of placed?.leaves() ?? []) {
      const reach =
        dotRadius + nameGap + (textWidth(n.data.name) * leafSize) / nameSize;
      const [sx, sy] = [Math.abs(Math.sin(n.x)), Math.abs(Math.cos(n.x))];
      if (n.y * sx > 0)
        fitX = Math.min(
          fitX,
          (size.width / 2 - margin - reach * sx) / (n.y * sx),
        );
      if (n.y * sy > 0)
        fitY = Math.min(
          fitY,
          (size.height / 2 - margin - reach * sy) / (n.y * sy),
        );
    }
    // A tree with no leaf away from the middle fills the box.
    if (!Number.isFinite(fitX)) fitX = size.width / 2 - margin;
    if (!Number.isFinite(fitY)) fitY = size.height / 2 - margin;
    fitX = Math.max(0, fitX);
    fitY = Math.max(0, fitY);
    const rx = Math.min(fitX, fitY * maxStretch);
    const ry = Math.min(fitY, fitX * maxStretch);

    const px = (n: Node) => rx * n.y * Math.sin(n.x);
    const py = (n: Node) => -ry * n.y * Math.cos(n.x);

    // Links are drawn on a circle of radius 1 and stretched to the ellipse;
    // their stroke keeps its width (chart.css).
    links.attr("transform", `scale(${rx},${ry})`);
    const curve = d3
      .linkRadial<Link, Node>()
      .angle((n) => n.x)
      .radius((n) => n.y);
    const paths = links
      .selectAll<SVGPathElement, Link>("path")
      .data(placed?.links() ?? [], (l) => nodeKey(l.target))
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "tree-link")
          .attr("d", curve)
          .call(fadeIn),
      );
    animate(paths).attr("d", curve);

    const at = (n: Node) => `translate(${px(n)},${py(n)})`;
    // A leaf's name points away from the middle; on the left half it is
    // turned round so it reads left to right.
    const flipped = (n: Node) => n.x >= Math.PI;
    const outward = (n: Node) =>
      (Math.atan2(py(n), px(n)) * 180) / Math.PI + (flipped(n) ? 180 : 0);

    // Parents' names, the root's first and then level by level, each at
    // the largest size that keeps it clear of the dots and the names
    // already placed.
    /** A parent name's size and side of its dot (-1 above, 1 below). */
    const parentFit = new Map<Node, { size: number; side: number } | null>();
    // The dots and the leaves' names are placed first; a leaf's name is
    // taken as the upright box round it.
    const taken: Box[] = (placed?.descendants() ?? []).flatMap((n) => {
      const dot: Box = [
        px(n) - dotRadius,
        py(n) - dotRadius,
        px(n) + dotRadius,
        py(n) + dotRadius,
      ];
      if (n.children) return [dot];
      const angle = Math.atan2(py(n), px(n));
      const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
      const from = dotRadius + nameGap;
      const to = from + (textWidth(n.data.name) * leafSize) / nameSize;
      const xs = [px(n) + ux * from, px(n) + ux * to];
      const ys = [py(n) + uy * from, py(n) + uy * to];
      const pad = leafSize / 2;
      return [
        dot,
        [
          Math.min(...xs) - pad,
          Math.min(...ys) - pad,
          Math.max(...xs) + pad,
          Math.max(...ys) + pad,
        ] as Box,
      ];
    });
    const parents = (placed?.descendants() ?? []).filter((n) => n.children);
    for (const n of parents) {
      // Above the dot first, then below; the root's name only below.
      const sides = n.parent ? [-1, 1] : [1];
      let fitted: { size: number; side: number } | null = null;
      for (let fs = nameSize; fs >= minNameSize && !fitted; fs--) {
        for (const side of sides) {
          const w = (textWidth(n.data.name) * fs) / nameSize;
          const cy = py(n) + side * (dotRadius + nameGap + fs / 2);
          const box: Box = [
            px(n) - w / 2,
            cy - fs / 2,
            px(n) + w / 2,
            cy + fs / 2,
          ];
          if (!taken.some((t) => overlaps(t, box))) {
            taken.push(box);
            fitted = { size: fs, side };
            break;
          }
        }
      }
      parentFit.set(n, fitted);
    }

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
        return g.call(fadeIn);
      })
      .classed("leaf", (n) => !n.children);
    groups.select("title").text(nodeTitle);
    groups
      .select("text")
      .text((n) => n.data.name)
      .classed("parent-name", (n) => !!n.children)
      .style("font-size", (n) =>
        n.children
          ? `${parentFit.get(n)?.size ?? nameSize}px`
          : `${leafSize}px`,
      )
      .attr("display", (n) => (n.children && !parentFit.get(n) ? "none" : null))
      .attr("transform", (n) => (n.children ? null : `rotate(${outward(n)})`))
      .attr("x", (n) =>
        n.children ? 0 : (flipped(n) ? -1 : 1) * (dotRadius + nameGap),
      )
      // A parent's name sits above or below its dot, where it fitted.
      .attr("y", (n) => {
        const fit = parentFit.get(n);
        return n.children && fit
          ? fit.side * (dotRadius + nameGap + fit.size / 2)
          : 0;
      })
      .attr("text-anchor", (n) =>
        n.children ? "middle" : flipped(n) ? "end" : "start",
      );
    animate(groups).attr("transform", at);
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
    root.selectAll("*").interrupt().interrupt("fade");
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default radialTree;
