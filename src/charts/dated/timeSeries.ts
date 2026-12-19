// src/charts/dated/timeSeries.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { dateFormat, numberFormat } from "@charts/format";
import type { DatedValue } from "@charts/shapes";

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

/** Area of a point symbol, in square units. */
/** The least room, in pixels, for one date label on the x axis. */
const tickSpacing = 70;

const symbolSize = 64;

const keyOf = (d: DatedValue) => d.date.getTime();

/**
 * A line through values over time, with a symbol at each value: x is the
 * date, y the value. Values are drawn in date order.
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

  let size: ChartSize = { width, height };
  let opts: TimeSeriesOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;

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
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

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
    animate(paths).attr("d", (d) => line(d));

    // One symbol per value, keyed by date, so a value keeps its node.
    const type = symbols[opts.symbol];
    const shape = type ? d3.symbol(type, symbolSize)() : null;
    const place = (d: DatedValue) => `translate(${x(d.date)},${y(d.value)})`;
    const marks = points
      .selectAll<SVGPathElement, DatedValue>("path")
      .data(shape ? sorted : [], keyOf)
      .join((enter) =>
        enter.append("path").attr("class", "point").attr("transform", place),
      )
      .attr("d", shape);
    animate(marks).attr("transform", place);

    // About one date per tickSpacing pixels, so the labels never touch.
    const [x0, x1] = x.range();
    const tickCount = Math.max(2, Math.floor((x1 - x0) / tickSpacing));
    animate(xAxis).call(
      d3.axisBottom(x).ticks(tickCount).tickFormat(dateFormat(opts.locale)),
    );
    animate(yAxis).call(
      d3.axisLeft(y).tickFormat(numberFormat(y, opts.locale)),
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
