// src/charts/labelled/radialBar.ts
import * as d3 from "d3";
import { nameLabels } from "@charts/core/nameLabels";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawUnit } from "@charts/core/unit";
import { amountFormat, numberFormat } from "@charts/core/format";
import type { LabelledValue } from "@charts/core/shapes";
import { animator } from "@charts/core/motion";
import {
  minTextSize,
  nameSize,
  textWidthAt,
  tickSize,
} from "@charts/core/labelParts";

type RadialBarOptions = ChartOptions & {
  /**
   * The radius the bars start from, as a fraction of the chart's radius,
   * from 0 to 1.
   */
  hole: number;
};

/** The shape of one bar, as d3.arc draws it. */
type Bar = {
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
};

/** The number of value rings drawn behind the bars. */
const ringCount = 3;

/** From a ring's top up to the unit, written over the ring's value. */
const unitRise = 16;

/** Space between the end of the plot and the labels, in the chart's units. */
const labelGap = 6;

/** Names shrink before the plot does, until it keeps this much of its size. */
const leastPlot = 0.85;

/**
 * An empty wedge at the top, in radians, where the rings' values are
 * written, clear of the bars and their labels.
 */
const topGap = 0.4;

/**
 * One bar per labelled value, in the order given, going clockwise from the
 * top. Each bar's length is its value on a radial scale, so its area grows
 * with the value. Rings behind the bars mark values, written in an empty
 * wedge at the top; each bar's label sits outside the plot, in the margin.
 * Where long labels need more room, they are written smaller, then the plot
 * shrinks.
 * Negative values count as zero.
 */
const radialBar: ChartFactory<LabelledValue[], RadialBarOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const rings = plot.append("g").attr("class", "rings");
  const bars = plot.append("g").attr("class", "bars");
  const labels = plot.append("g").attr("class", "radial-bar-labels");

  const angle = d3
    .scaleBand<string>()
    .range([topGap / 2, 2 * Math.PI - topGap / 2])
    .padding(0.1);
  const radius = d3.scaleRadial();
  const arc = d3.arc<Bar>();

  // The shape each bar was last drawn with, so a transition starts there.
  const drawn = new WeakMap<SVGPathElement, Bar>();

  let size: ChartSize = { width, height };
  let opts: RadialBarOptions = initial;
  let current: LabelledValue[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: RadialBarOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    plot.attr("transform", `translate(${size.width / 2},${size.height / 2})`);
  }

  /** The angle of the middle of a bar. */
  const mid = (d: LabelledValue) => angle(d.label)! + angle.bandwidth() / 2;

  /** Which end of its label sits at the plot: labels face out. */
  const anchor = (d: LabelledValue) => {
    const x = Math.sin(mid(d));
    return Math.abs(x) < 0.1 ? "middle" : x > 0 ? "start" : "end";
  };

  /**
   * The size of the labels and the radius of the plot that keep every
   * label inside the chart. Needs the angles.
   */
  function fit(data: LabelledValue[]) {
    const most = Math.max(
      0,
      Math.min(size.width, size.height) / 2 - opts.margin,
    );
    // The largest radius that leaves each label room at the side it faces.
    const roomAt = (fontSize: number) =>
      data.reduce((least, d) => {
        if (anchor(d) === "middle") return least;
        const room = size.width / 2 - textWidthAt(d.label, fontSize);
        return Math.min(least, room / Math.abs(Math.sin(mid(d))) - labelGap);
      }, most);
    let fontSize = nameSize;
    while (fontSize > minTextSize && roomAt(fontSize) < most * leastPlot)
      fontSize = Math.max(minTextSize, fontSize - 1);
    return { fontSize, outer: Math.max(0, roomAt(fontSize)) };
  }

  /** The point at angle a (0 at the top, clockwise) and distance r. */
  const at = (a: number, r: number): [number, number] => [
    Math.sin(a) * r,
    -Math.cos(a) * r,
  ];

  function render(data: LabelledValue[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);

    const value = (d: LabelledValue) => Math.max(0, d.value);
    const hi = d3.max(data, value) ?? 0;
    angle.domain(data.map((d) => d.label));
    radius.domain([0, hi > 0 ? hi : 1]).nice();
    const { fontSize, outer } = fit(data);
    const inner = outer * Math.min(1, Math.max(0, opts.hole));
    radius.range([inner, outer]);

    const shape = (d: LabelledValue): Bar => {
      const start = angle(d.label)!;
      return {
        startAngle: start,
        endAngle: start + angle.bandwidth(),
        innerRadius: inner,
        outerRadius: radius(value(d)),
      };
    };

    // Rings at round values, each with its value written at the top.
    const format = numberFormat(radius, opts.locale);
    const ticks = radius.ticks(ringCount).filter((t) => t > 0);
    const ring = rings
      .selectAll<SVGGElement, number>("g.ring")
      .data(ticks, (t) => t)
      .join((enter) => {
        const g = enter.append("g").attr("class", "ring");
        g.append("circle");
        g.append("text").attr("dy", "-0.3em").attr("text-anchor", "middle");
        return g;
      });
    ring.select("circle").attr("r", (t) => radius(t));
    ring
      .select("text")
      .attr("y", (t) => -radius(t))
      .text(format);
    // The unit over the outermost value.
    drawUnit(
      rings,
      ticks.length ? opts.unit : undefined,
      [0, -radius(ticks[ticks.length - 1] ?? 0) - unitRise],
      "middle",
      tickSize,
    );

    // Keyed by label, so a bar keeps its node when its value changes.
    const paths = bars
      .selectAll<SVGPathElement, LabelledValue>("path")
      .data(data, (d) => d.label)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "radial-bar")
          .call((p) => p.append("title"))
          .each(function (d) {
            // A new bar grows outward from the inner radius.
            drawn.set(this, { ...shape(d), outerRadius: inner });
          }),
      );
    // Each bar's name and value as hover text.
    const valueText = amountFormat(opts);
    paths.select("title").text((d) => `${d.label}: ${valueText(d.value)}`);

    if (smooth) {
      paths
        .transition()
        .duration(duration)
        .attrTween("d", function (d) {
          const next = shape(d);
          const grow = d3.interpolate(drawn.get(this) ?? next, next);
          drawn.set(this, next);
          return (t) => arc(grow(t)) ?? "";
        });
    } else {
      paths.each(function (d) {
        drawn.set(this, shape(d));
      });
      paths.attr("d", function () {
        return arc(drawn.get(this)!);
      });
    }

    // Labels sit just outside the plot, facing out: left of centre they
    // end at their point, right of it they start there.
    const place = (d: LabelledValue) =>
      `translate(${at(mid(d), outer + labelGap)})`;
    const texts = nameLabels<LabelledValue>(
      labels,
      data,
      (d) => d.label,
      (d) => `${d.label}: ${valueText(d.value)}`,
      (t) =>
        t
          .attr("class", "radial-bar-label")
          .attr("dy", "0.35em")
          .attr("transform", place),
    )
      .text((d) => d.label)
      .style("font-size", `${fontSize}px`)
      .attr("text-anchor", anchor);
    animate(texts).attr("transform", place);
  }

  function update(data: LabelledValue[], options?: RadialBarOptions) {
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

export default radialBar;
