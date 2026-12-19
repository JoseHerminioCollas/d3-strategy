// src/charts/points/scatterPlot.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { fadeIn, fadeName } from "@charts/motion";
import {
  drawPointAxes,
  pointKey,
  pointScales,
  pointTitle,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/shapes";
import { textWidth } from "@charts/labelParts";

type ScatterOptions = ChartOptions &
  PointsOptions & {
    /**
     * Bubbles: each point's area shows its `size`, and a label is written
     * in its bubble where it fits. Otherwise every point is one small dot.
     */
    sized: boolean;
  };

/** Radius of a dot, and of a bubble with no size. */
const dotRadius = 3.5;

/** The largest bubble's radius, as a share of the plot's shorter side. */
const bubbleShare = 0.1;

/** Room kept between a label and its bubble's edge, on each side. */
const labelPad = 2;

type Mark = { p: Point; key: string };

/**
 * Points on a plane against linear x and y axes, one dot each, with the
 * point's label and values as hover text. As a bubble chart (`sized`),
 * each point's area shows its size, the largest drawn first so smaller
 * ones stay on top, and a label is written in a bubble wide enough for it.
 * New points fade in; the axes appear in place on load.
 */
const scatterPlot: ChartFactory<Point[], ScatterOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const dots = svg.append("g").attr("class", "points");
  const labels = svg.append("g").attr("class", "point-labels");

  let size: ChartSize = { width, height };
  let opts: ScatterOptions = initial;
  let current: Point[] = [];
  let destroyed = false;
  let axesDrawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ScatterOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Point[], animated: boolean) {
    current = data;
    const { duration, margin, sized } = opts;
    const smooth = animated && duration > 0;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (smooth ? s.transition().duration(duration) : s) as unknown as S;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fade = (s: d3.Selection<any, any, any, any>) =>
      fadeIn(s, smooth, duration);

    const side = Math.min(size.width, size.height) - 2 * margin;
    const largest = sized ? Math.max(dotRadius, bubbleShare * side) : dotRadius;
    const area = d3
      .scaleSqrt()
      .domain([0, d3.max(data, (p) => p.size) ?? 1])
      .range([0, largest]);
    const radius = (p: Point) =>
      sized && p.size !== undefined ? area(p.size) : dotRadius;
    const scales = pointScales(data, {
      ...size,
      margin,
      inset: largest,
      xScale: opts.xScale,
      xLabel: opts.xLabel,
    });
    const { x, y } = scales;

    // Largest first, so the smaller bubbles are drawn over them.
    const marks: Mark[] = data
      .map((p, i) => ({ p, key: pointKey(p, i) }))
      .sort((a, b) => radius(b.p) - radius(a.p));
    const title = pointTitle(opts);
    const circles = dots
      .selectAll<SVGCircleElement, Mark>("circle.point")
      .data(marks, (m) => m.key)
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "point")
          .attr("cx", (m) => x(m.p.x))
          .attr("cy", (m) => y(m.p.y))
          .attr("r", (m) => radius(m.p))
          .call((c) => c.append("title"))
          .call(fade),
      )
      .classed("bubble", sized)
      .order();
    circles.select("title").text((m) => title(m.p));
    animate(circles)
      .attr("cx", (m) => x(m.p.x))
      .attr("cy", (m) => y(m.p.y))
      .attr("r", (m) => radius(m.p));

    // A bubble's label, where the bubble is wide enough for it.
    const fits = (m: Mark) =>
      sized &&
      !!m.p.label &&
      textWidth(m.p.label) + 2 * labelPad <= 2 * radius(m.p);
    const texts = labels
      .selectAll<SVGTextElement, Mark>("text")
      .data(marks.filter(fits), (m) => m.key)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "point-label")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("x", (m) => x(m.p.x))
          .attr("y", (m) => y(m.p.y))
          .call(fade),
      )
      .text((m) => m.p.label!);
    animate(texts)
      .attr("x", (m) => x(m.p.x))
      .attr("y", (m) => y(m.p.y));

    drawPointAxes(xAxis, yAxis, scales, opts, axesDrawn ? animate : (s) => s);
    if (data.length) axesDrawn = true;
  }

  function update(data: Point[], options?: ScatterOptions) {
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

export default scatterPlot;
