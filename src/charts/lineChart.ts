// src/charts/lineChart.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";

export type LineChartOptions = ChartOptions;

const defaults = {
  margin: 30,
  duration: 750,
  label: "Line chart",
};

/** A line through the values in order: x is the index, y the value. */
const lineChart: ChartFactory<number[], LineChartOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();
  const y = d3.scaleLinear();

  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const lines = svg.append("g").attr("class", "lines");

  let size: ChartSize = { width, height };
  let opts = { ...defaults, ...initial };
  let current: number[] = [];
  let destroyed = false;

  // Rule 4: options replace, never merge. Missing fields return to defaults.
  function setOptions(options: LineChartOptions) {
    opts = { ...defaults, ...options };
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

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration } = opts;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    // The y domain follows the data, including negative values.
    const [lo = 0, hi = 1] = d3.extent(data);
    x.domain([0, Math.max(data.length - 1, 1)]);
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const line = d3.line<number>(
      (_, i) => x(i),
      (d) => y(d),
    );

    // One path, drawn only when there is data (rule 2: no marks before update).
    const paths = lines
      .selectAll<SVGPathElement, number[]>("path")
      .data(data.length ? [data] : [])
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", (d) => line(d)),
      );

    animate(paths).attr("d", (d) => line(d));
    animate(xAxis).call(d3.axisBottom(x));
    animate(yAxis).call(d3.axisLeft(y));
  }

  function update(data: number[], options?: LineChartOptions) {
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

export default lineChart;
