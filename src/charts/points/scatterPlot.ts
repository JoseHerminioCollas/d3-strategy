// src/charts/points/scatterPlot.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import {
  drawPointAxes,
  pointKey,
  pointScales,
  pointTitle,
  type PointsOptions,
} from "./pointsParts";
import type { Point } from "@charts/core/shapes";
import { nameSize, tickSize, textWidthAt } from "@charts/core/labelParts";
import { type Box, overlaps, placeLabels, textBox } from "@charts/core/labels";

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

/** The room at the top a bubble chart gives its size key. */
const sizeKeyRoom = 22;

/** The largest and smallest radius of a size key's circle. */
const keyRadius = 9;
const keyRadiusMin = 2;

/** Space after a key circle and its number, and between two of them. */
const keyGap = 4;

/**
 * The values a size key shows, largest first: up to three round values
 * (1, 2 or 5 times a power of ten), each with a quarter or less of the
 * area of the one before, whose circles fit the key's line and can be
 * seen.
 */
export function sizeKeyValues(
  most: number,
  radius: (value: number) => number,
): number[] {
  if (!(most > 0)) return [];
  const round: number[] = [];
  const top = Math.floor(Math.log10(most));
  for (let k = top; k >= top - 4; k--)
    for (const m of [5, 2, 1]) round.push(m * 10 ** k);
  const fits = round.filter(
    (v) => v <= most && radius(v) <= keyRadius && radius(v) >= keyRadiusMin,
  );
  const shown: number[] = [];
  for (const v of fits) {
    if (shown.length === 3) break;
    if (!shown.length || v <= shown[shown.length - 1] / 4) shown.push(v);
  }
  return shown.reverse();
}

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
 * beside it, at the name size or smaller down to the smallest text, clear of
 * the labels of larger bubbles and of other bubbles' middles; one with no
 * room is left to the hover text (labels.ts). A key above the plot,
 * titled with `sizeLabel`, gives a few round sizes as circles at the
 * same scale (sizeKeyValues), small enough for one line. Points without
 * sizes are drawn as dots, with no key.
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
  const sizeKey = svg.append("g").attr("class", "size-key");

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
    const { duration, margin } = opts;
    // With no sizes to show, bubbles are dots, and there is no size key.
    const most = d3.max(data, (p) => p.size);
    const sized = opts.sized && most !== undefined;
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
      .domain([0, most ?? 1])
      .range([0, largest]);
    const radius = (p: Point) =>
      sized && p.size !== undefined ? area(p.size) : dotRadius;
    const scales = pointScales(data, {
      ...size,
      margin,
      inset: largest,
      topRoom: sized ? sizeKeyRoom : 0,
      xScale: opts.xScale,
      xLabel: opts.xLabel,
    });
    const { x, y, box } = scales;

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
      .classed("bubble", opts.sized)
      .order();
    circles.select("title").text((m) => title(m.p));
    animate(circles)
      .attr("cx", (m) => x(m.p.x))
      .attr("cy", (m) => y(m.p.y))
      .attr("r", (m) => radius(m.p));

    // Bubbles' labels, the largest bubbles' first: in the bubble if the
    // label fits there, else beside it (labels.ts).
    const labelled = opts.sized ? marks.filter((m) => m.p.label) : [];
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

    // The size key: round sizes as circles, smallest first, each with its
    // number after it, after the title; its right end over the plot's.
    // Round values have one significant digit, however small.
    const format = new Intl.NumberFormat(opts.locale, {
      maximumSignificantDigits: 1,
    }).format;
    const values = sized ? sizeKeyValues(area.domain()[1], area) : [];
    const xs: number[] = [];
    let at = 0;
    for (const v of values) {
      const r = area(v);
      xs.push(at + r);
      at += 2 * r + keyGap + textWidthAt(format(v), tickSize) + 2 * keyGap;
    }
    const keyWidth = Math.max(0, at - 2 * keyGap);
    sizeKey
      .attr("display", values.length ? null : "none")
      .attr(
        "transform",
        `translate(${box.right - keyWidth},${box.top - 23 - keyRadius})`,
      );
    sizeKey
      .selectAll("circle")
      .data(values)
      .join("circle")
      .attr("cx", (_, i) => xs[i])
      .attr("r", (v) => area(v));
    sizeKey
      .selectAll("text.size-key-value")
      .data(values)
      .join("text")
      .attr("class", "size-key-value")
      .attr("x", (v, i) => xs[i] + area(v) + keyGap)
      .attr("dy", "0.35em")
      .text((v) => format(v));
    sizeKey
      .selectAll("text.key-title")
      .data(values.length ? [opts.sizeLabel ?? "Size"] : [])
      .join("text")
      .attr("class", "key-title")
      .attr("text-anchor", "end")
      .attr("x", -2 * keyGap)
      .attr("dy", "0.35em")
      .text((t) => t);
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
