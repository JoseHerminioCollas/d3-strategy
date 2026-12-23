// src/charts/hierarchy/sunburst.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { TreeNode } from "@charts/shapes";
import {
  groupColor,
  lineHeight,
  nameSize,
  nodeKey,
  nodeTitle,
  textWidth,
  textWidthAt,
  tickSize,
  toHierarchy,
} from "@charts/labelParts";
import { firstFit } from "@charts/labels";

type Part = d3.HierarchyRectangularNode<TreeNode>;

/** The shape of one ring segment, as d3.arc draws it. */
type Segment = {
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
};

/**
 * A name that doesn't fit at the name size is tried smaller, down to this
 * (the tick size), before it is hidden.
 */
const minFitSize = tickSize;

/** Space at each end of a segment's name. */
const inset = 3;

/** The least radius of the root's disc, as a share of the whole. */
const minCore = 0.15;

/** Charts on the page, so each one's name paths get ids of their own. */
let instances = 0;

/** A point at `radius` and `angle`, clockwise from the top, as d3.arc has. */
const point = (radius: number, angle: number) =>
  `${radius * Math.sin(angle)},${-radius * Math.cos(angle)}`;

/**
 * The arc a line of a name is written on, from angle `a0` to `a1`:
 * clockwise on the top half, and the other way on the bottom half, so the
 * name is never upside down.
 */
function linePath(radius: number, a0: number, a1: number, bottom: boolean) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return bottom
    ? `M${point(radius, a1)}A${radius},${radius} 0 ${large} 0 ${point(radius, a0)}`
    : `M${point(radius, a0)}A${radius},${radius} 0 ${large} 1 ${point(radius, a1)}`;
}

/** A name's lines at `size`, kept as words that fit in the given width. */
function wrap(name: string, width: number, size: number): string[] | null {
  const lines: string[] = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && textWidthAt(`${last} ${word}`, size) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else if (textWidthAt(word, size) <= width) {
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
 * fits, or else curves along its ring, wrapped over lines if need be, smaller
 * down to minFitSize if it must, or else hidden; every segment has its
 * name as hover text.
 */
const sunburst: ChartFactory<TreeNode> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const segments = plot.append("g").attr("class", "segments");
  const names = plot.append("g").attr("class", "segment-labels");
  // The arcs the names along the rings are written on.
  const linePaths = svg.append("defs");
  const ids = `sunburst-${++instances}-`;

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
    const bottomHalf = (p: Part) =>
      middle(p) > Math.PI / 2 && middle(p) < (3 * Math.PI) / 2;
    /**
     * Whether a straight name, `long` by `deep`, running out along segment
     * `p` from its middle, lies inside it. Straight text bulges past a
     * curved edge, so its corners are tested.
     */
    const fitsOut = (p: Part, long: number, deep: number) => {
      const r = (p.y0 + p.y1) / 2;
      const inner = r - long / 2;
      const half = (p.x1 - p.x0) / 2;
      return (
        inner >= p.y0 &&
        Math.hypot(r + long / 2, deep / 2) <= p.y1 &&
        (half >= Math.PI / 2 || Math.atan2(deep / 2, inner) <= half)
      );
    };
    /** The middle of each of `n` lines along segment `p`'s ring, the first
     * nearest the top of the page as the name reads. */
    const lineRadii = (p: Part, n: number, line: number) => {
      const r = (p.y0 + p.y1) / 2;
      const up = bottomHalf(p) ? -1 : 1;
      return d3.range(n).map((i) => r + up * ((n - 1) / 2 - i) * line);
    };
    /** Whether `lines` fit along segment `p`'s ring, each on its own arc. */
    const fitsAlong = (p: Part, lines: string[], size: number) => {
      const line = lineHeight(size);
      if (lines.length * line > p.y1 - p.y0) return false;
      const radii = lineRadii(p, lines.length, line);
      return lines.every(
        (l, i) => textWidthAt(l, size) + 2 * inset <= (p.x1 - p.x0) * radii[i],
      );
    };
    type Fit = { how: "out" | "along"; lines: string[] };
    /**
     * How the name fits at `size`: out along the segment on one line, along
     * its ring on as many lines as the ring is deep, or not at all.
     */
    const fitAt = (p: Part, size: number): Fit | null => {
      const name = p.data.name;
      const line = lineHeight(size);
      if (!p.parent) {
        return textWidthAt(name, size) <= 2 * p.y1
          ? { how: "out", lines: [name] }
          : null;
      }
      if (fitsOut(p, textWidthAt(name, size) + 2 * inset, line)) {
        return { how: "out", lines: [name] };
      }
      // Wrapped to the arc at the middle of the ring, then to the arc
      // nearest the centre, the shortest a line can have.
      for (const r of [(p.y0 + p.y1) / 2, p.y0 + line / 2]) {
        const lines = wrap(name, (p.x1 - p.x0) * r - 2 * inset, size);
        if (lines && fitsAlong(p, lines, size)) return { how: "along", lines };
      }
      return null;
    };
    // Each name at the name size, or smaller if it must (labels.ts).
    const fits = new Map(
      parts.map((p) => [p, firstFit(nameSize, minFitSize, (s) => fitAt(p, s))]),
    );
    const fit = (p: Part) => fits.get(p)?.fit ?? null;
    // A name out along its segment is turned to it; one along the ring is
    // written on arcs (linePath) and not turned.
    const place = (p: Part) => {
      if (!p.parent || fit(p)?.how === "along") return null;
      const degrees = (middle(p) * 180) / Math.PI;
      const at = `rotate(${degrees - 90}) translate(${(p.y0 + p.y1) / 2},0)`;
      return `${at} rotate(${degrees < 180 ? 0 : 180})`;
    };

    // The arcs for the names along the rings: a line's baseline is just
    // off its middle, toward the bottom of the page as the name reads.
    type LineArc = { id: string; d: string; text: string };
    const arcsOf = new Map<Part, LineArc[]>();
    parts.forEach((p, k) => {
      const f = fits.get(p);
      if (f?.fit.how !== "along") return;
      const bottom = bottomHalf(p);
      const radii = lineRadii(p, f.fit.lines.length, lineHeight(f.size));
      const drop = (f.size * 7) / 20;
      arcsOf.set(
        p,
        f.fit.lines.map((text, i) => ({
          id: `${ids}${k}-${i}`,
          d: linePath(radii[i] + (bottom ? drop : -drop), p.x0, p.x1, bottom),
          text,
        })),
      );
    });
    linePaths
      .selectAll("path")
      .data([...arcsOf.values()].flat(), (a) => (a as LineArc).id)
      .join("path")
      .attr("id", (a) => a.id)
      .attr("d", (a) => a.d);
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
      .style("font-size", (p) => {
        const size = fits.get(p)?.size;
        return size !== undefined && size < nameSize ? `${size}px` : null;
      })
      .each(function (p) {
        const along = arcsOf.get(p) ?? [];
        d3.select(this)
          .selectAll("textPath")
          .data(along)
          .join("textPath")
          .attr("href", (a) => `#${a.id}`)
          .attr("startOffset", "50%")
          .text((a) => a.text);
        // Other names' lines are stacked about the middle of the segment.
        const lines = along.length ? [] : (fit(p)?.lines ?? [p.data.name]);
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
