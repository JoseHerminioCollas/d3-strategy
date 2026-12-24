// src/charts/labelled/barChart.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { numberFormat, valueFormat } from "@charts/core/format";
import type { LabelledValue } from "@charts/core/shapes";
import { animator } from "@charts/core/motion";
import {
  textWidthAt,
  tickCount,
  tickSize,
  valueSize,
  yTickSpacing,
} from "@charts/core/labelParts";

/** The least space between two axis labels. */
const labelGap = 4;

/** Room for the value axis's ticks, between its numbers and its line. */
const tickRoom = 10;

/**
 * One bar per labelled value, in the order given, with the value written
 * above it (below it for negative values). Values may be negative. The
 * left margin widens when the axis's numbers need more room. When
 * any value is too wide for its bar, none are written; every bar's label
 * and value are its hover text. When the labels on the axis would touch, only every second
 * (or third, and so on) one is written.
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
  // The axes move only once they have been drawn with data: on load they
  // appear in place, while the bars grow.
  let axesDrawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    const { margin } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    y.range([size.height - margin, margin]);
  }

  function render(data: LabelledValue[], animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);

    // Bars grow from zero, so the y domain always includes it.
    const lo = Math.min(0, d3.min(data, (d) => d.value) ?? 0);
    const hi = Math.max(0, d3.max(data, (d) => d.value) ?? 0);
    x.domain(data.map((d) => d.label));
    y.domain(lo === hi ? [0, 1] : [lo, hi]).nice();
    const yTicks = tickCount(y, yTickSpacing);
    const yFormat = numberFormat(y, opts.locale, yTicks);
    const numbers = y
      .ticks(yTicks)
      .map((t) => textWidthAt(yFormat(t), tickSize));
    const left = Math.max(margin, (d3.max(numbers) ?? 0) + tickRoom);
    x.range([left, size.width - margin]);

    // Keyed by label, so a bar keeps its node when its value changes.
    const rects = bars
      .selectAll<SVGRectElement, LabelledValue>("rect")
      .data(data, (d) => d.label)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "bar")
          .call((r) => r.append("title"))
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

    const format = valueFormat(opts.locale);
    rects.select("title").text((d) => `${d.label}: ${format(d.value)}`);

    // Each value is written just outside its bar's end, keyed like the bars.
    // Values are written only when all of them fit their bars: a few
    // scattered values would read as noise.
    const allFit = data.every(
      (d) => textWidthAt(format(d.value), valueSize) <= x.bandwidth(),
    );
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
      .text((d) => format(d.value))
      .attr("display", allFit ? null : "none");

    animate(texts)
      .attr("x", (d) => x(d.label)! + x.bandwidth() / 2)
      .attr("y", valueY);

    // The label axis sits on the zero line.
    // Write every k-th label, k as small as lets the longest one fit.
    const widest = d3.max(data, (d) => textWidthAt(d.label, tickSize)) ?? 0;
    const every = Math.max(1, Math.ceil((widest + labelGap) / x.step()));
    const animateAxis = animator(animated && axesDrawn, duration);
    animateAxis(xAxis)
      .attr("transform", `translate(0,${y(0)})`)
      .call(
        d3
          .axisBottom(x)
          .tickSizeOuter(0)
          .tickValues(x.domain().filter((_, i) => i % every === 0)),
      );
    animateAxis(yAxis)
      .attr("transform", `translate(${left},0)`)
      .call(d3.axisLeft(y).ticks(yTicks).tickFormat(yFormat));
    if (data.length) axesDrawn = true;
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
