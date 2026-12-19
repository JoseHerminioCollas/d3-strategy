// src/charts/hierarchy/circlePacking.ts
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

type Circle = d3.HierarchyCircularNode<TreeNode>;

/** Space between neighboring circles. */
const padding = 3;

/** Width of the band inside a group's circle where its name is written. */
const band = 13;

/** The names' size, in px, when there is room for it. */
const nameSize = 10;

/** A leaf's name is not written smaller than this, in px. */
const minLeafSize = 6;

/** A group's name is not written smaller than this, in px. */
const minGroupSize = 7;

/** Share of the band's upper half a group's name may take. */
const arcFill = 0.85;

/** Charts on the page, so each one's name paths get ids of their own. */
let instances = 0;

/**
 * Sets each node's radius, with every leaf `leaf` across, and its
 * children's places relative to its centre: siblings packed close, a gap
 * round them, and round a group's leaves a band for its name.
 */
function measure(n: Circle, leaf: number, rel: Map<Circle, [number, number]>) {
  if (!n.children) {
    n.r = leaf;
    return;
  }
  for (const c of n.children) measure(c, leaf, rel);
  // Each child is packed as a circle one gap wider, so they stay apart.
  const circles = n.children.map((c) => ({ x: 0, y: 0, r: c.r + padding / 2 }));
  d3.packSiblings(circles);
  const around = d3.packEnclose(circles)!;
  n.children.forEach((c, i) =>
    rel.set(c, [circles[i].x - around.x, circles[i].y - around.y]),
  );
  n.r = around.r + (n.parent ? band : padding / 2);
}

/** Moves each node to its place, from its parent's centre. */
function place(
  n: Circle,
  x: number,
  y: number,
  rel: Map<Circle, [number, number]>,
) {
  n.x = x;
  n.y = y;
  for (const c of n.children ?? []) {
    const [dx, dy] = rel.get(c)!;
    place(c, x + dx, y + dy, rel);
  }
}

/**
 * Packs the tree into a circle `side` across: the largest leaves that fit,
 * found by halving, since the gaps and bands do not grow with them.
 */
function pack(tree: d3.HierarchyNode<TreeNode>, side: number): Circle {
  const root = tree as Circle;
  const rel = new Map<Circle, [number, number]>();
  let lo = 0;
  let hi = side / 2;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    measure(root, mid, rel);
    if (root.r <= side / 2) lo = mid;
    else hi = mid;
  }
  measure(root, lo, rel);
  place(root, side / 2, side / 2, rel);
  return root;
}

/** The arc over the top of a circle of radius `r`, left to right. */
const topArc = (r: number) => `M${-r},0A${r},${r} 0 0 1 ${r},0`;

/**
 * Every node as a circle inside its parent's circle, each leaf the same
 * size, so a circle's area grows with the number of leaves in it. Leaves
 * are filled in the color of their top-level group, parents outlined. A
 * leaf's name is written in it, smaller if it must be; a group's name runs
 * along the top of a band kept free inside its circle. A name with no room
 * even when smaller is left out; every circle has its name as hover text.
 */
const circlePacking: ChartFactory<TreeNode> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const circles = plot.append("g").attr("class", "circles");
  const leafNames = plot.append("g").attr("class", "pack-names");
  const groupNames = plot.append("g").attr("class", "pack-group-names");
  const ids = `pack-${++instances}-`;
  let nextId = 0;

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

    const side = Math.max(0, Math.min(size.width, size.height) - 2 * margin);
    plot.attr(
      "transform",
      `translate(${(size.width - side) / 2},${(size.height - side) / 2})`,
    );
    const tree = toHierarchy(data);
    const placed = tree ? pack(tree, side) : null;

    const at = (c: Circle) => `translate(${c.x},${c.y})`;
    const groups = circles
      .selectAll<SVGGElement, Circle>("g.pack-node")
      .data(placed?.descendants() ?? [], nodeKey)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "pack-node")
          .attr("transform", at);
        g.append("title");
        g.append("circle");
        return g;
      })
      .classed("leaf", (c) => !c.children)
      .attr("data-color", groupColor);
    groups.select("title").text(nodeTitle);
    const all = placed?.descendants() ?? [];

    // A leaf's name in its middle, as large as fits across it.
    const leafSize = (c: Circle) =>
      Math.min(nameSize, (nameSize * (2 * c.r - 3)) / textWidth(c.data.name));
    const texts = leafNames
      .selectAll<SVGTextElement, Circle>("text")
      .data(
        all.filter((c) => !c.children && c.parent),
        nodeKey,
      )
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "pack-name")
          .attr("dy", "0.35em")
          .attr("text-anchor", "middle")
          .attr("transform", at),
      )
      .text((c) => c.data.name)
      .style("font-size", (c) => `${leafSize(c)}px`)
      .attr("display", (c) => (leafSize(c) >= minLeafSize ? null : "none"));
    animate(texts).attr("transform", at);

    // A group's name along the middle of its band, over the top.
    const arcRadius = (c: Circle) => c.r - band / 2;
    const groupSize = (c: Circle) =>
      Math.min(
        nameSize,
        (nameSize * arcFill * Math.PI * arcRadius(c)) / textWidth(c.data.name),
      );
    const labels = groupNames
      .selectAll<SVGGElement, Circle>("g.pack-label")
      .data(
        all.filter((c) => c.children && c.parent),
        nodeKey,
      )
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "pack-label")
          .attr("transform", at);
        const id = () => `${ids}${nextId++}`;
        g.append("path")
          .attr("id", id)
          .attr("fill", "none")
          .attr("d", (c) => topArc(arcRadius(c)));
        g.append("text")
          .attr("class", "pack-name parent-name")
          .attr("dy", "0.35em")
          .append("textPath")
          .attr("href", function () {
            const path = this.parentNode!.previousSibling as SVGPathElement;
            return `#${path.id}`;
          })
          .attr("startOffset", "50%")
          .attr("text-anchor", "middle");
        return g;
      });
    labels
      .select("text")
      .style("font-size", (c) => `${groupSize(c)}px`)
      .attr("display", (c) => (groupSize(c) >= minGroupSize ? null : "none"))
      .select("textPath")
      .text((c) => c.data.name);
    animate(labels).attr("transform", at);
    animate(labels.select("path")).attr("d", (c) => topArc(arcRadius(c)));
    animate(groups).attr("transform", at);
    animate(groups.select("circle")).attr("r", (c) => c.r);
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

export default circlePacking;
