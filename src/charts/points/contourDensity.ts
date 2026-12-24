// src/charts/points/contourDensity.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import { levelCount } from "@charts/core/labelParts";
import {
  drawPointAxes,
  drawPointKey,
  fittingInset,
  movePoints,
  pastEdge,
  pointKeyRoom,
  pointKey,
  pointScales,
  pointTargets,
  pointTitle,
  type Placed,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/core/shapes";

type ContourOptions = ChartOptions &
  PointsOptions & {
    /**
     * How far each point's weight spreads, in px: larger gives smoother,
     * rounder contours (`d3.contourDensity`'s bandwidth).
     */
    bandwidth: number;
    /**
     * The words at the two ends of the key to the five levels, for the
     * thinnest and the thickest, such as ["Sparser", "Denser"]: a contour
     * level has no value of its own to show.
     */
    levelWords: [string, string];
  };

/** Radius of a point's dot. */
const dotRadius = 2.5;

/** How near a dot the pointer finds it, in px. */
const targetRadius = 14;

/** The number of contour lines asked of `d3.contourDensity`. */
const thresholds = 10;

/** Charts on the page, so each one's clip path gets an id of its own. */
let instances = 0;

type Mark = { p: Point; key: string };

/**
 * Where points lie thickest: contours of their density, estimated with
 * `d3.contourDensity`, shaded from light to dark in five levels, over the
 * points as small dots with their values as hover text, which the pointer
 * finds from a little way off (pointTargets), and a key to the
 * levels, between `levelWords`, above the plot. The scales
 * leave room for whole contours at the plot's edges (fittingInset); while
 * they move they are clipped to it. When the points move, the contours are drawn again
 * on every frame of the move; the axes appear in place on load.
 */
const contourDensity: ChartFactory<Point[], ContourOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const clipId = `contour-clip-${++instances}`;
  const clip = svg.append("clipPath").attr("id", clipId).append("rect");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const plot = svg.append("g");
  const contours = plot
    .append("g")
    .attr("class", "contours")
    .attr("clip-path", `url(#${clipId})`);
  const dots = plot.append("g").attr("class", "points");
  const key = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: ContourOptions = initial;
  let current: Point[] = [];
  let destroyed = false;
  let axesDrawn = false;
  /** Where each point was last drawn, by key, for the next move. */
  let drawnAt = new Map<string, Placed>();

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ContourOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Point[], animated: boolean) {
    current = data;
    const { duration, bandwidth } = opts;
    const smooth = animated && duration > 0;
    const animateAxis = animator(smooth && axesDrawn, duration);

    const density = d3
      .contourDensity<Placed>()
      .x((p) => p[0])
      .y((p) => p[1])
      .size([Math.max(1, size.width), Math.max(1, size.height)])
      .bandwidth(Math.max(1, bandwidth))
      .thresholds(thresholds);
    const path = d3.geoPath();
    const scalesAt = (inset: number) =>
      pointScales(data, { ...size, ...opts, inset, topRoom: pointKeyRoom });
    const inset = fittingInset(size, (inset) => {
      if (!data.length) return 0;
      const { x, y, box } = scalesAt(inset);
      // The first contour is the outermost.
      const [outer] = density(data.map((p): Placed => [x(p.x), y(p.y)]));
      return outer?.coordinates.length ? pastEdge(box, path.bounds(outer)) : 0;
    });
    const scales = scalesAt(inset);
    const { x, y, box } = scales;
    clip
      .attr("x", box.left)
      .attr("y", box.top)
      .attr("width", box.right - box.left)
      .attr("height", box.bottom - box.top);
    const marks: Mark[] = data.map((p, i) => ({ p, key: pointKey(p, i) }));
    const after: Placed[] = data.map((p) => [x(p.x), y(p.y)]);
    const from = marks.map((m) => drawnAt.get(m.key));
    const before = from.every(Boolean) ? (from as Placed[]) : after;

    const title = pointTitle(opts);
    const spots = dots
      .selectAll<SVGGElement, Mark>("g.point-spot")
      .data(marks, (m) => m.key)
      .join((enter) => {
        const g = enter.append("g").attr("class", "point-spot");
        g.append("title");
        g.append("path").attr("class", "point-target");
        g.append("circle").attr("class", "point").attr("r", dotRadius);
        return g;
      });
    spots.select("title").text((m) => title(m.p));
    const targets = spots.select("path.point-target");

    const draw = (places: Placed[]) => {
      const bands = places.length ? density(places) : [];
      contours
        .selectAll<SVGPathElement, d3.ContourMultiPolygon>("path.contour")
        .data(bands)
        .join("path")
        .attr("class", "contour")
        .attr("data-level", (_, i) =>
          Math.min(levelCount, 1 + Math.floor((i * levelCount) / bands.length)),
        )
        .attr("d", path);
      spots.attr("transform", (_, i) => `translate(${places[i]})`);
      const shapes = pointTargets(places, targetRadius);
      targets.attr("d", (_, i) => shapes[i]);
    };
    const first = !drawnAt.size;
    movePoints(plot, before, after, smooth ? duration : 0, draw);
    if (first && data.length) fadeIn(plot, smooth, duration);
    drawnAt = new Map(marks.map((m, i) => [m.key, after[i]]));

    drawPointAxes(xAxis, yAxis, scales, opts, animateAxis);
    if (data.length) axesDrawn = true;
    drawPointKey(key, opts.levelWords, box);
    key.attr("display", data.length ? null : "none");
  }

  function update(data: Point[], options?: ContourOptions) {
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
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default contourDensity;
