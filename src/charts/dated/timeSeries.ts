// src/charts/dated/timeSeries.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { dateFormat, numberFormat } from "@charts/core/format";
import type { DatedValue } from "@charts/core/shapes";
import { drawDateBands } from "./datedParts";
import { animator } from "@charts/core/motion";
import {
  dateTickSpacing,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";

/** The point symbols the chart can draw, or none. */
const symbols = {
  circle: d3.symbolCircle,
  square: d3.symbolSquare,
  triangle: d3.symbolTriangle,
  none: null,
};

type TimeSeriesOptions = ChartOptions & {
  /** The symbol drawn at each value. */
  symbol: keyof typeof symbols;
};

/** Area of a point symbol, in square units, when the dates leave room. */
const symbolSize = 64;

/** The smallest area symbols shrink to: about the line's own width. */
const leastSymbolSize = 4;

const keyOf = (d: DatedValue) => d.date.getTime();

/**
 * A line through values over time, with a symbol at each value: x is the
 * date, y the value. Values are drawn in date order. Symbols shrink when
 * the dates are too close together for them to stand apart.
 */
const timeSeries: ChartFactory<DatedValue[], TimeSeriesOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleTime();
  const y = d3.scaleLinear();

  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const lines = svg.append("g").attr("class", "lines");
  const points = svg.append("g").attr("class", "points");
  const bands = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: TimeSeriesOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;
  // The number of points the drawn path has. A transition blends the old
  // path into the new one point by point, which works only when the counts
  // match: otherwise the path folds back on itself as it moves.
  let pathPoints = 0;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: TimeSeriesOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    const { margin } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    x.range([margin, size.width - margin]);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: DatedValue[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const animate = animator(animated, duration);

    const sorted = d3.sort(data, keyOf);
    const [start, end] = d3.extent(sorted, (d) => d.date);
    const [lo = 0, hi = 1] = d3.extent(sorted, (d) => d.value);
    x.domain(start && end ? [start, end] : [new Date(0), new Date(1)]);
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const line = d3.line<DatedValue>(
      (d) => x(d.date),
      (d) => y(d.value),
    );

    // One path, drawn only when there is data (rule 2: no marks before update).
    const paths = lines
      .selectAll<SVGPathElement, DatedValue[]>("path")
      .data(sorted.length ? [sorted] : [])
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", (d) => line(d)),
      );
    // A different number of points is redrawn at once, not blended; a
    // move still running is stopped first, so it can't overwrite the path.
    const samePoints = sorted.length === pathPoints;
    pathPoints = sorted.length;
    if (!samePoints) paths.interrupt();
    animator(animated && samePoints, duration)(paths).attr("d", (d) => line(d));

    // One symbol per value, keyed by date, so a value keeps its node.
    const type = symbols[opts.symbol];
    const [left, right] = x.range();
    const spacing = (right - left) / Math.max(1, sorted.length - 1);
    const area = Math.max(leastSymbolSize, Math.min(symbolSize, spacing ** 2));
    const shape = type ? d3.symbol(type, area)() : null;
    const place = (d: DatedValue) => `translate(${x(d.date)},${y(d.value)})`;
    const marks = points
      .selectAll<SVGPathElement, DatedValue>("path")
      .data(shape ? sorted : [], keyOf)
      .join((enter) =>
        enter.append("path").attr("class", "point").attr("transform", place),
      )
      .attr("d", shape);
    animate(marks).attr("transform", place);
    // Each value's date and value as hover text, over the line.
    drawDateBands(bands, sorted, x, y, opts.locale);

    // About one date per dateTickSpacing pixels, so the labels never touch.
    const dateTicks = tickCount(x, dateTickSpacing);
    animate(xAxis).call(
      d3.axisBottom(x).ticks(dateTicks).tickFormat(dateFormat(opts.locale)),
    );
    const yTicks = tickCount(y, yTickSpacing);
    animate(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, opts.locale, yTicks)),
    );
  }

  function update(data: DatedValue[], options?: TimeSeriesOptions) {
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

export default timeSeries;
