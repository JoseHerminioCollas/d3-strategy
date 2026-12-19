// src/charts/dated/areaChart.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { dateFormat, numberFormat } from "@charts/format";
import type { DatedValue } from "@charts/shapes";

/** The least room, in pixels, for one date label on the x axis. */
const tickSpacing = 70;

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

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;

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
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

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
    animate(shapes.select<SVGPathElement>("path.area")).attr("d", area);
    animate(shapes.select<SVGPathElement>("path.area-line")).attr("d", line);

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
