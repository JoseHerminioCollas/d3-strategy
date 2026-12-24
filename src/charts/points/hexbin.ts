// src/charts/points/hexbin.ts
import * as d3 from "d3";
import { hexbin as d3Hexbin, type HexbinBin } from "d3-hexbin";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import { valueFormat } from "@charts/core/format";
import { levelCount, type LevelStep } from "@charts/core/labelParts";
import {
  drawPointAxes,
  drawPointKey,
  fittingInset,
  movePoints,
  pastEdge,
  pointKeyRoom,
  pointKey,
  pointScales,
  pointWords,
  type Placed,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/core/shapes";

type HexbinOptions = ChartOptions &
  PointsOptions & {
    /** The size of each hexagon, center to corner, in px. */
    radius: number;
  };

/** The most point names a hexagon's hover text lists. */
const namesShown = 8;

/** Up to this many points in the fullest hexagon, the key lists each count. */
const fewCounts = 5;

/**
 * The key to the hexagons' levels. A drawn hexagon holds at least one
 * point, so the key starts at 1. With few points in the fullest, the
 * levels run from zero and some go unused, so the key gives a square per
 * level used, with the counts it stands for ("1", "4–5"); otherwise five
 * squares from 1 to the most.
 */
function countKey(
  most: number,
  level: (count: number) => number,
  format: (n: number) => string,
): [string, string] | LevelStep[] {
  if (most > fewCounts) return ["1", format(most)];
  const steps: { level: number; from: number; to: number }[] = [];
  for (let n = 1; n <= most; n++) {
    const last = steps[steps.length - 1];
    if (last && last.level === level(n)) last.to = n;
    else steps.push({ level: level(n), from: n, to: n });
  }
  return steps.map((st) => ({
    level: st.level,
    text:
      st.from === st.to
        ? format(st.from)
        : `${format(st.from)}–${format(st.to)}`,
  }));
}

/** Charts on the page, so each one's clip path gets an id of its own. */
let instances = 0;

type Bin = HexbinBin<Placed>;

/**
 * Where points lie thickest: the plot cut into hexagons (d3-hexbin), each
 * holding points shaded light to dark in five levels by how many it
 * holds, out of the most any holds, so the fullest are always darkest;
 * empty ones are not drawn. Each
 * hexagon has its count as hover text, with the names of its points when
 * they have labels, and a key above the plot, titled with what is counted
 * (`pointNames`), gives the levels by count (countKey). The scales leave
 * room for whole hexagons at the plot's edges (fittingInset); while they
 * move they are clipped to it. When the points move, the hexagons are counted again on every
 * frame of the move; the axes appear in place on load.
 */
const hexbin: ChartFactory<Point[], HexbinOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const clipId = `hexbin-clip-${++instances}`;
  const clip = svg.append("clipPath").attr("id", clipId).append("rect");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const plot = svg.append("g");
  const hexes = plot
    .append("g")
    .attr("class", "hexes")
    .attr("clip-path", `url(#${clipId})`);
  const key = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: HexbinOptions = initial;
  let current: Point[] = [];
  let destroyed = false;
  let axesDrawn = false;
  /** Where each point was last drawn, by key, for the next move. */
  let drawnAt = new Map<string, Placed>();

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: HexbinOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Point[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const smooth = animated && duration > 0;
    const animateAxis = animator(smooth && axesDrawn, duration);

    const radius = Math.max(1, opts.radius);
    const scalesAt = (inset: number) =>
      pointScales(data, { ...size, ...opts, inset, topRoom: pointKeyRoom });
    // Half a hexagon's width; its half height is the radius.
    const half = radius * Math.sin(Math.PI / 3);
    const inset = fittingInset(size, (inset) => {
      const { x, y, box } = scalesAt(inset);
      const filled = d3Hexbin<Placed>().radius(radius)(
        data.map((p): Placed => [x(p.x), y(p.y)]),
      );
      return (
        d3.max(filled, (b) =>
          pastEdge(box, [
            [b.x - half, b.y - radius],
            [b.x + half, b.y + radius],
          ]),
        ) ?? 0
      );
    });
    const scales = scalesAt(inset);
    const { x, y, box } = scales;
    clip
      .attr("x", box.left)
      .attr("y", box.top)
      .attr("width", box.right - box.left)
      .attr("height", box.bottom - box.top);
    const keys = data.map((p, i) => pointKey(p, i));
    const after: Placed[] = data.map((p) => [x(p.x), y(p.y)]);
    const from = keys.map((k) => drawnAt.get(k));
    const before = from.every(Boolean) ? (from as Placed[]) : after;

    const bins = d3Hexbin<Placed>()
      .radius(radius)
      .extent([
        [box.left, box.top],
        [box.right, box.bottom],
      ]);
    const hexagon = bins.hexagon();
    const format = valueFormat(opts.locale);
    key.attr("display", data.length ? null : "none");
    const [one, several] = pointWords(opts);
    const keyTitle = `${several[0].toUpperCase()}${several.slice(1)} per hexagon`;
    const draw = (places: Placed[]) => {
      const filled = bins(places);
      // A bin holds the very places it was given, so each finds its point.
      const index = new Map(places.map((p, i) => [p, i]));
      const hover = (b: Bin) => {
        const count = `${format(b.length)} ${b.length === 1 ? one : several}`;
        const names = b
          .map((p) => data[index.get(p)!]?.label)
          .filter((n): n is string => !!n);
        if (!names.length) return count;
        const shown = names.slice(0, namesShown).join(", ");
        const more = names.length - namesShown;
        return `${count}: ${shown}${more > 0 ? ` and ${more} more` : ""}`;
      };
      const most = d3.max(filled, (b) => b.length) ?? 1;
      const level = d3
        .scaleQuantize<number>()
        // From zero, so the fullest are darkest even when each holds one.
        .domain([0, most])
        .range(d3.range(1, levelCount + 1));
      // Joined by position, as the contours are: the hexagons are counted
      // again on every frame, and a resize moves every center, so the
      // elements are a pool, reused in order.
      hexes
        .selectAll<SVGPathElement, Bin>("path.hex")
        .data(filled)
        .join((enter) =>
          enter
            .append("path")
            .attr("class", "hex")
            .attr("d", hexagon)
            .call((s) => s.append("title")),
        )
        .attr("transform", (b) => `translate(${b.x},${b.y})`)
        .attr("data-level", (b) => level(b.length))
        .select("title")
        .text(hover);
      drawPointKey(key, countKey(most, level, format), box, keyTitle);
    };
    const first = !drawnAt.size;
    movePoints(plot, before, after, smooth ? duration : 0, draw);
    // The hexagons' shape follows the radius, which options can change.
    hexes.selectAll("path.hex").attr("d", hexagon);
    if (first && data.length) fadeIn(plot, smooth, duration);
    drawnAt = new Map(keys.map((k, i) => [k, after[i]]));

    drawPointAxes(xAxis, yAxis, scales, opts, animateAxis);
    if (data.length) axesDrawn = true;
  }

  function update(data: Point[], options?: HexbinOptions) {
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

export default hexbin;
