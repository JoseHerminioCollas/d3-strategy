// src/charts/hierarchy/sunburst.ts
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

/** The shape of one ring segment, as d3.arc draws it. */
type Segment = {
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
};

/** The least arc length, at a segment's middle, for its name to fit across. */
const minNameArc = 11;

/** Space at each end of a segment's name. */
const inset = 3;

/** The least radius of the root's disc, as a share of the whole. */
const minCore = 0.15;

/** A name's lines, kept as words that fit in the given width. */
function wrap(name: string, width: number): string[] | null {
  const lines: string[] = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && textWidth(`${last} ${word}`) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else if (textWidth(word) <= width) {
      lines.push(word);
    } else {
      return null;
    }
  }
  return lines;
}

const segmentOf = (p: Part): Segment => ({
  startAngle: p.x0,
  endAngle: p.x1,
  innerRadius: p.y0,
  outerRadius: p.y1,
});

/**
 * The tree as rings: the root a disc in the middle, each level a ring
 * further out, each node a segment spanning its leaves, every leaf the same
 * angle. A leaf's segment reaches the outer edge, however deep it is.
 * The disc is only as big as the root's name needs, within limits, so the
 * rings have more depth for their names. Segments take the color of their
 * group (labelParts.ts). A segment's name runs outward along it where it
 * fits, or else along its ring, wrapped over lines if need be; every
 * segment has its name as hover text.
 */
const sunburst: ChartFactory<TreeNode> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const segments = plot.append("g").attr("class", "segments");
  const names = plot.append("g").attr("class", "segment-labels");

  const arc = d3.arc<Segment>().padAngle(0.004).padRadius(100);

  // The shape each segment was last drawn with, so a transition starts there.
  const drawn = new WeakMap<SVGPathElement, Segment>();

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
    const smooth = animated && duration > 0;

    const radius = Math.max(0, Math.min(size.width, size.height) / 2 - margin);
    const tree = toHierarchy(data);
    const levels = (tree?.height ?? 0) + 1;
    const placed = tree
      ? d3.partition<TreeNode>().size([2 * Math.PI, levels])(tree)
      : null;
    // The disc fits the root's name, but is no smaller than minCore of the
    // radius and no bigger than an equal share; the rings split the rest.
    const core =
      levels === 1
        ? radius
        : Math.min(
            radius / levels,
            Math.max(radius * minCore, textWidth(data.name) / 2 + inset),
          );
    const ring = (radius - core) / Math.max(1, levels - 1);
    const at = (level: number) => (level <= 0 ? 0 : core + (level - 1) * ring);
    for (const p of placed?.descendants() ?? []) {
      p.y0 = at(p.y0);
      p.y1 = at(p.y1);
    }
    // Leaves above the deepest level reach the edge too, so the rim is
    // whole and a shallow leaf has room for its name.
    for (const leaf of placed?.leaves() ?? []) leaf.y1 = radius;
    const parts = placed?.descendants() ?? [];

    const paths = segments
      .selectAll<SVGPathElement, Part>("path")
      .data(parts, nodeKey)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "segment")
          .call((p) => p.append("title"))
          .each(function (p) {
            // A new segment grows from nothing at its start angle.
            drawn.set(this, { ...segmentOf(p), endAngle: p.x0 });
          }),
      )
      .attr("data-color", groupColor);
    paths.select("title").text(nodeTitle);
    if (smooth) {
      paths
        .transition()
        .duration(duration)
        .attrTween("d", function (p) {
          const next = segmentOf(p);
          const turn = d3.interpolate(drawn.get(this) ?? next, next);
          drawn.set(this, next);
          return (t) => arc(turn(t)) ?? "";
        });
    } else {
      paths.each(function (p) {
        drawn.set(this, segmentOf(p));
      });
      paths.attr("d", function () {
        return arc(drawn.get(this)!);
      });
    }

    // A name runs outward from the middle of its segment, turned round on
    // the left half so it reads left to right. The root's sits flat in the
    // middle.
    const middle = (p: Part) => (p.x0 + p.x1) / 2;
    const thickness = (p: Part) => p.y1 - p.y0;
    const arcLength = (p: Part) => (p.x1 - p.x0) * ((p.y0 + p.y1) / 2);
    type Fit = { how: "out" | "along"; lines: string[] };
    /**
     * How the name fits: out along the segment on one line, along its ring
     * on as many lines as the ring is deep, or not at all.
     */
    const fit = (p: Part): Fit | null => {
      const name = p.data.name;
      const w = textWidth(name) + 2 * inset;
      if (!p.parent) {
        return textWidth(name) <= 2 * p.y1
          ? { how: "out", lines: [name] }
          : null;
      }
      if (w <= thickness(p) && arcLength(p) >= minNameArc) {
        return { how: "out", lines: [name] };
      }
      const lines = wrap(name, arcLength(p) - 2 * inset);
      if (lines && lines.length * minNameArc <= thickness(p)) {
        return { how: "along", lines };
      }
      return null;
    };
    const place = (p: Part) => {
      if (!p.parent) return null;
      const degrees = (middle(p) * 180) / Math.PI;
      const r = (p.y0 + p.y1) / 2;
      const at = `rotate(${degrees - 90}) translate(${r},0)`;
      // Along the ring the name is turned across the segment, and on the
      // lower half turned the other way, so it is never upside down.
      if (fit(p)?.how === "along") {
        return `${at} rotate(${degrees > 90 && degrees < 270 ? -90 : 90})`;
      }
      return `${at} rotate(${degrees < 180 ? 0 : 180})`;
    };
    const texts = names
      .selectAll<SVGTextElement, Part>("text")
      .data(parts, nodeKey)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "segment-label")
          .attr("text-anchor", "middle")
          .attr("transform", place),
      )
      .attr("display", (p) => (fit(p) ? null : "none"))
      .each(function (p) {
        // The lines are stacked about the middle of the segment.
        const lines = fit(p)?.lines ?? [p.data.name];
        d3.select(this)
          .selectAll("tspan")
          .data(lines)
          .join("tspan")
          .attr("x", 0)
          .attr("dy", (_, i) =>
            i === 0 ? `${0.35 - ((lines.length - 1) * 1.1) / 2}em` : "1.1em",
          )
          .text((line) => line);
      });
    (smooth ? texts.transition().duration(duration) : texts).attr(
      "transform",
      place,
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

export default sunburst;
