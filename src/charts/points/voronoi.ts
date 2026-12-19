// src/charts/points/voronoi.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { fadeIn, fadeName } from "@charts/motion";
import {
  drawPointAxes,
  movePoints,
  pointKey,
  pointScales,
  pointTitle,
  type Placed,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/shapes";

/** Radius of a point's dot. */
const dotRadius = 2.5;

type Mark = { p: Point; key: string };

/**
 * Points on a plane, each in its Voronoi cell (the part of the plot
 * nearer to it than to any other point, from `d3.Delaunay`), over the
 * Delaunay triangles that join neighboring points. A cell is its point's
 * hover target. When the points move, the cells and triangles are drawn
 * again on every frame of the move; new cells fade in, and the axes
 * appear in place on load.
 */
type VoronoiOptions = ChartOptions & PointsOptions;

const voronoi: ChartFactory<Point[], VoronoiOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const plot = svg.append("g");
  const mesh = plot.append("path").attr("class", "delaunay");
  const cells = plot.append("g").attr("class", "voronoi-cells");
  const dots = plot.append("g").attr("class", "points");

  let size: ChartSize = { width, height };
  let opts: VoronoiOptions = initial;
  let current: Point[] = [];
  let destroyed = false;
  let axesDrawn = false;
  /** Where each point was last drawn, by key, for the next move. */
  let drawnAt = new Map<string, Placed>();

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: VoronoiOptions) {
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fade = (s: d3.Selection<any, any, any, any>) =>
      fadeIn(s, smooth, duration);

    const scales = pointScales(data, { ...size, ...opts });
    const { x, y } = scales;
    const marks: Mark[] = data.map((p, i) => ({ p, key: pointKey(p, i) }));
    const after: Placed[] = data.map((p) => [x(p.x), y(p.y)]);
    // The move starts where each point was drawn, if every one was.
    const from = marks.map((m) => drawnAt.get(m.key));
    const before = from.every(Boolean) ? (from as Placed[]) : after;

    const title = pointTitle(opts);
    const cellPaths = cells
      .selectAll<SVGPathElement, Mark>("path.voronoi-cell")
      .data(marks, (m) => m.key)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "voronoi-cell")
          .call((c) => c.append("title"))
          .call(fade),
      );
    cellPaths.select("title").text((m) => title(m.p));
    const circles = dots
      .selectAll<SVGCircleElement, Mark>("circle.point")
      .data(marks, (m) => m.key)
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "point")
          .attr("r", dotRadius)
          .call(fade),
      );

    const { box } = scales;
    const bounds: [number, number, number, number] = [
      box.left,
      box.top,
      box.right,
      box.bottom,
    ];
    const draw = (places: Placed[]) => {
      const delaunay = d3.Delaunay.from(places);
      const cellsOf = delaunay.voronoi(bounds);
      mesh.attr("d", places.length > 1 ? delaunay.render() : null);
      cellPaths.attr("d", (_, i) => cellsOf.renderCell(i) || null);
      circles
        .attr("cx", (_, i) => places[i][0])
        .attr("cy", (_, i) => places[i][1]);
    };
    movePoints(plot, before, after, smooth ? duration : 0, draw);
    drawnAt = new Map(marks.map((m, i) => [m.key, after[i]]));

    drawPointAxes(xAxis, yAxis, scales, opts, axesDrawn ? animate : (s) => s);
    if (data.length) axesDrawn = true;
  }

  function update(data: Point[], options?: VoronoiOptions) {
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

export default voronoi;
