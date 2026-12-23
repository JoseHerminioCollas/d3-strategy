// src/charts/points/scatterPlot.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { animator, fadeIn, fadeName } from "@charts/motion";
import {
  drawPointAxes,
  pointKey,
  pointScales,
  pointTitle,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/shapes";
import { nameSize, textWidthAt, tickSize } from "@charts/labelParts";
import { type Box, overlaps, placeLabels, textBox } from "@charts/labels";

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

/** Space between a bubble's edge and a label written beside it. */
const labelGap = 3;

type Mark = { p: Point; key: string };
/** Where a bubble's label is drawn, from the bubble's middle. */
type LabelPlace = {
  dx: number;
  dy: number;
  anchor: "start" | "middle" | "end";
};

/**
 * Points on a plane against linear x and y axes, one dot each, with the
 * point's label and values as hover text. As a bubble chart (`sized`),
 * each point's area shows its size, the largest drawn first so smaller
 * ones stay on top. A bubble's label is written in it if it fits, else
 * beside it, at the name size or smaller down to the tick size, clear of
 * the labels of larger bubbles and of other bubbles' middles; one with no
 * room is left to the hover text (labels.ts).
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
    const animate = animator(smooth, duration);
    const animateAxis = animator(smooth && axesDrawn, duration);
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

    // Bubbles' labels, the largest bubbles' first: in the bubble if the
    // label fits there, else beside it (labels.ts).
    const labelled = sized ? marks.filter((m) => m.p.label) : [];
    // A label beside a bubble stays in the plot; one in its bubble goes
    // wherever the bubble does.
    const [xa, xb] = x.range();
    const [ya, yb] = y.range();
    const inPlot = ([l, t, r, b]: Box) =>
      l >= Math.min(xa, xb) &&
      r <= Math.max(xa, xb) &&
      t >= Math.min(ya, yb) &&
      b <= Math.max(ya, yb);
    const middles: Box[] = marks.map((m) => [
      x(m.p.x) - dotRadius,
      y(m.p.y) - dotRadius,
      x(m.p.x) + dotRadius,
      y(m.p.y) + dotRadius,
    ]);
    const placed = placeLabels(
      labelled.map((m) => {
        const r = radius(m.p);
        const cx = x(m.p.x);
        const cy = y(m.p.y);
        const label = m.p.label!;
        // Other bubbles' middles, which no label may cover.
        const others = middles.filter((_, i) => marks[i] !== m);
        return {
          size: nameSize,
          places: (fs: number) => {
            const off = r + labelGap;
            const beside: LabelPlace[] = [
              { dx: off, dy: 0, anchor: "start" },
              { dx: -off, dy: 0, anchor: "end" },
              { dx: 0, dy: -off - fs / 2, anchor: "middle" },
              { dx: 0, dy: off + fs / 2, anchor: "middle" },
            ];
            const inside =
              textWidthAt(label, fs) + 2 * labelPad <= 2 * r &&
              fs + 2 * labelPad <= 2 * r;
            return [
              ...(inside ? [{ dx: 0, dy: 0, anchor: "middle" } as const] : []),
              ...beside,
            ]
              .map((place) => ({
                box: textBox(
                  cx + place.dx,
                  cy + place.dy,
                  label,
                  fs,
                  place.anchor,
                ),
                place,
              }))
              .filter(
                ({ box, place }) =>
                  (place.dx === 0 && place.dy === 0) || inPlot(box),
              )
              .filter(({ box }) => !others.some((o) => overlaps(o, box)));
          },
        };
      }),
      { minSize: tickSize },
    );
    const where = new Map(labelled.map((m, i) => [m, placed[i]]));
    const texts = labels
      .selectAll<SVGTextElement, Mark>("text")
      .data(
        labelled.filter((m) => where.get(m)),
        (m) => m.key,
      )
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "point-label")
          .attr("dy", "0.35em")
          .attr("x", (m) => x(m.p.x) + where.get(m)!.place.dx)
          .attr("y", (m) => y(m.p.y) + where.get(m)!.place.dy)
          .call(fade),
      )
      .text((m) => m.p.label!)
      .attr("text-anchor", (m) => where.get(m)!.place.anchor)
      .style("font-size", (m) => {
        const size = where.get(m)!.size;
        return size < nameSize ? `${size}px` : null;
      });
    animate(texts)
      .attr("x", (m) => x(m.p.x) + where.get(m)!.place.dx)
      .attr("y", (m) => y(m.p.y) + where.get(m)!.place.dy);

    drawPointAxes(xAxis, yAxis, scales, opts, animateAxis);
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
