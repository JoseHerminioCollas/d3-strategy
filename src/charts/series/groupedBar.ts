// src/charts/series/groupedBar.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawYUnit, yTitleRoom } from "@charts/core/unit";
import { numberFormat, amountFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import {
  drawKey,
  seriesColor,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";
import { bandX } from "./seriesParts";
import type { Series } from "@charts/core/shapes";

/** Space between the key and the plot. */
const keyGap = 10;

/** One bar: series `s` (its position `k`) at the x at position `i`. */
type Bar = { name: string; k: number; i: number; value: number };

/**
 * A group of bars per x, one bar per series side by side, each series in
 * its own color, named in a key above the plot. Values may be negative;
 * bars grow from the zero line, where the x axis sits. Every bar has its
 * series, x and value as hover text. The axes appear in place on load.
 */
const groupedBar: ChartFactory<Series> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scaleLinear();
  const inner = d3.scaleBand<string>().padding(0.05);

  const key = svg.append("g").attr("class", "series-key");
  const groups = svg.append("g").attr("class", "bar-groups");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Series = { x: [], series: [] };
  let destroyed = false;
  let axesDrawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    const { margin } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: Series, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);
    const animateAxis = animator(smooth && axesDrawn, duration);

    const n = data.x.length;
    // The key sits in the top margin; when it takes more than one line,
    // the plot starts lower.
    key.attr("transform", `translate(${margin},${margin / 2})`);
    const keyHeight = drawKey(
      key,
      data.series.map((s) => s.name),
      [margin, size.width - margin],
      (s) => fadeIn(s, smooth, duration),
    );
    // Under the key, the unit is written on top of the value axis.
    const top =
      Math.max(margin, margin / 2 + keyHeight + keyGap) +
      (opts.unit ? yTitleRoom : 0);
    drawYUnit(svg, opts.unit, top);
    y.range([size.height - margin, top]);

    const { band, axis, labels } = bandX(
      data,
      [margin, size.width - margin],
      opts.locale,
    );
    inner.domain(data.series.map((s) => s.name)).range([0, band.bandwidth()]);

    const values = data.series.flatMap((s) => s.values.slice(0, n));
    const lo = Math.min(0, d3.min(values) ?? 0);
    const hi = Math.max(0, d3.max(values) ?? 0);
    y.domain(lo === hi ? [0, 1] : [lo, hi]).nice();

    // A group per x, keyed by position, and in it a bar per series, keyed
    // by name, so a bar keeps its node when its value changes.
    const columns = groups
      .selectAll<SVGGElement, number>("g.bar-group")
      .data(d3.range(n), (i) => i)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "bar-group")
          .attr("transform", (i) => `translate(${band(String(i))},0)`),
      );
    animate(columns).attr(
      "transform",
      (i) => `translate(${band(String(i))},0)`,
    );

    const bars = columns
      .selectAll<SVGRectElement, Bar>("rect")
      .data(
        (i) =>
          data.series.map((s, k) => ({
            name: s.name,
            k,
            i,
            value: s.values[i],
          })),
        (b) => b.name,
      )
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "series-bar")
          .attr("x", (b) => inner(b.name)!)
          .attr("width", inner.bandwidth())
          .attr("y", y(0))
          .attr("height", 0)
          .call((r) => r.append("title")),
      )
      .attr("data-series", (b) => seriesColor(b.k));
    const format = amountFormat(opts);
    bars
      .select("title")
      .text((b) => `${b.name}, ${labels[b.i]}: ${format(b.value)}`);
    animate(bars)
      .attr("x", (b) => inner(b.name)!)
      .attr("width", inner.bandwidth())
      .attr("y", (b) => y(Math.max(0, b.value)))
      .attr("height", (b) => Math.abs(y(b.value) - y(0)));

    // The x axis sits on the zero line.
    animateAxis(xAxis)
      .attr("transform", `translate(0,${y(0)})`)
      .call(axis);
    const yTicks = tickCount(y, yTickSpacing);
    animateAxis(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, opts.locale, yTicks)),
    );
    if (n) axesDrawn = true;
  }

  function update(data: Series, options?: ChartOptions) {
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

export default groupedBar;
