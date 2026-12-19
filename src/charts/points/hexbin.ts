// src/charts/points/hexbin.ts
import * as d3 from "d3";
import { hexbin as d3Hexbin, type HexbinBin } from "d3-hexbin";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { fadeIn, fadeName } from "@charts/motion";
import {
  drawPointAxes,
  movePoints,
  pointKey,
  pointScales,
  type Placed,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/shapes";

type HexbinOptions = ChartOptions &
  PointsOptions & {
    /** The size of each hexagon, center to corner, in px. */
    radius: number;
  };

/** The number of colors the hexagons are shaded in (`--chart-level-*`). */
const levels = 5;

/** Charts on the page, so each one's clip path gets an id of its own. */
let instances = 0;

type Bin = HexbinBin<Placed>;

/**
 * Where points lie thickest: the plot cut into hexagons (d3-hexbin), each
 * holding points shaded light to dark in five levels by how many it
 * holds, out of the most any holds, so the fullest are always darkest;
 * empty ones are not drawn. Each
 * hexagon has its count as hover text. The hexagons are clipped to the
 * plot. When the points move, the hexagons are counted again on every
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
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (smooth ? s.transition().duration(duration) : s) as unknown as S;

    const scales = pointScales(data, { ...size, ...opts });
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

    const radius = Math.max(1, opts.radius);
    const bins = d3Hexbin<Placed>()
      .radius(radius)
      .extent([
        [box.left, box.top],
        [box.right, box.bottom],
      ]);
    const hexagon = bins.hexagon();
    const draw = (places: Placed[]) => {
      const filled = bins(places);
      const most = d3.max(filled, (b) => b.length) ?? 1;
      const level = d3
        .scaleQuantize<number>()
        // From zero, so the fullest are darkest even when each holds one.
        .domain([0, most])
        .range(d3.range(1, levels + 1));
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
        .text((b) => (b.length === 1 ? "1 point" : `${b.length} points`));
    };
    const first = !drawnAt.size;
    movePoints(plot, before, after, smooth ? duration : 0, draw);
    // The hexagons' shape follows the radius, which options can change.
    hexes.selectAll("path.hex").attr("d", hexagon);
    if (first && data.length) fadeIn(plot, smooth, duration);
    drawnAt = new Map(keys.map((k, i) => [k, after[i]]));

    drawPointAxes(xAxis, yAxis, scales, opts, axesDrawn ? animate : (s) => s);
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
