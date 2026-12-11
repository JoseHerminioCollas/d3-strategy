// src/charts/barChart.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import { numberFormat, valueFormat } from "./format";
import type { LabelledValue } from "./shapes";

/**
 * One bar per labelled value, in the order given, with the value written
 * above it (below it for negative values). Values may be negative.
 */
const barChart: ChartFactory<LabelledValue[]> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleBand<string>().padding(0.1);
  const y = d3.scaleLinear();

  const bars = svg
    .append("g")
    .attr("class", "bars")
    .attr("fill", "currentcolor");
  const values = svg.append("g").attr("class", "bar-values");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: LabelledValue[] = [];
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
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: LabelledValue[], animated: boolean) {
    current = data;
    const { duration } = opts;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    // Bars grow from zero, so the y domain always includes it.
    const lo = Math.min(0, d3.min(data, (d) => d.value) ?? 0);
    const hi = Math.max(0, d3.max(data, (d) => d.value) ?? 0);
    x.domain(data.map((d) => d.label));
    y.domain(lo === hi ? [0, 1] : [lo, hi]).nice();

    // Keyed by label, so a bar keeps its node when its value changes.
    const rects = bars
      .selectAll<SVGRectElement, LabelledValue>("rect")
      .data(data, (d) => d.label)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "bar")
          .attr("x", (d) => x(d.label)!)
          .attr("width", x.bandwidth())
          .attr("y", y(0))
          .attr("height", 0),
      );

    animate(rects)
      .attr("x", (d) => x(d.label)!)
      .attr("width", x.bandwidth())
      .attr("y", (d) => y(Math.max(0, d.value)))
      .attr("height", (d) => Math.abs(y(d.value) - y(0)));

    // Each value is written just outside its bar's end, keyed like the bars.
    const format = valueFormat(opts.locale);
    const valueY = (d: LabelledValue) =>
      d.value < 0 ? y(d.value) + 12 : y(d.value) - 4;
    const texts = values
      .selectAll<SVGTextElement, LabelledValue>("text")
      .data(data, (d) => d.label)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "bar-value")
          .attr("text-anchor", "middle")
          .attr("x", (d) => x(d.label)! + x.bandwidth() / 2)
          .attr("y", y(0)),
      )
      .text((d) => format(d.value));

    animate(texts)
      .attr("x", (d) => x(d.label)! + x.bandwidth() / 2)
      .attr("y", valueY);

    // The label axis sits on the zero line.
    animate(xAxis)
      .attr("transform", `translate(0,${y(0)})`)
      .call(d3.axisBottom(x).tickSizeOuter(0));
    animate(yAxis).call(
      d3.axisLeft(y).tickFormat(numberFormat(y, opts.locale)),
    );
  }

  function update(data: LabelledValue[], options?: ChartOptions) {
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

export default barChart;
