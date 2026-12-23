// src/charts/dated/areaChart.ts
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

const keyOf = (d: DatedValue) => d.date.getTime();

/**
 * The area between values over time and zero, with a line along its top:
 * x is the date, y the value. Values are drawn in date order; the y axis
 * always includes zero, so the area's size reads as the amount.
 */
const areaChart: ChartFactory<DatedValue[]> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleTime();
  const y = d3.scaleLinear();

  const areas = svg.append("g").attr("class", "areas");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const bands = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;
  // The number of points the drawn path has. A transition blends the old
  // path into the new one point by point, which works only when the counts
  // match: otherwise the path folds back on itself as it moves.
  let pathPoints = 0;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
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
    const lo = Math.min(0, d3.min(sorted, (d) => d.value) ?? 0);
    const hi = Math.max(0, d3.max(sorted, (d) => d.value) ?? 0);
    x.domain(start && end ? [start, end] : [new Date(0), new Date(1)]);
    y.domain(lo === hi ? [0, 1] : [lo, hi]).nice();

    const area = d3
      .area<DatedValue>()
      .x((d) => x(d.date))
      .y0(y(0))
      .y1((d) => y(d.value));
    const line = area.lineY1();

    // One area and one line, drawn only when there is data (rule 2).
    const shapes = areas
      .selectAll<SVGGElement, DatedValue[]>("g.area-shape")
      .data(sorted.length ? [sorted] : [])
      .join((enter) => {
        const g = enter.append("g").attr("class", "area-shape");
        g.append("path").attr("class", "area").attr("d", area);
        g.append("path")
          .attr("class", "area-line")
          .attr("fill", "none")
          .attr("d", line);
        return g;
      });
    // A different number of points is redrawn at once, not blended; a
    // move still running is stopped first, so it can't overwrite the path.
    const samePoints = sorted.length === pathPoints;
    pathPoints = sorted.length;
    if (!samePoints) shapes.selectAll("path").interrupt();
    const animatePath = animator(animated && samePoints, duration);
    animatePath(shapes.select<SVGPathElement>("path.area")).attr("d", area);
    animatePath(shapes.select<SVGPathElement>("path.area-line")).attr(
      "d",
      line,
    );

    // Each value's date and value as hover text, over the area.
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

  function update(data: DatedValue[], options?: ChartOptions) {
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

export default areaChart;
