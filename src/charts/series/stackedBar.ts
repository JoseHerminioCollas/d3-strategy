// src/charts/series/stackedBar.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawYUnit, yTitleRoom } from "@charts/core/unit";
import { numberFormat, valueAxisLeft, amountFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import {
  drawKey,
  seriesColor,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";
import { bandX } from "./seriesParts";
import type { Series, SeriesLine } from "@charts/core/shapes";

/** Space between the key and the plot. */
const keyGap = 10;

/** One series' piece of the bar at the x at position `i`. */
type Piece = { s: SeriesLine; i: number; y0: number; y1: number };

/**
 * A bar per x, made of one piece per series stacked in series order, each
 * series in its own color, named in a key above the plot. Negative values
 * stack down from the zero line, positive ones up (d3.stackOffsetDiverging).
 * Every piece has its series, x and value as hover text. The axes appear
 * in place on load.
 */
const stackedBar: ChartFactory<Series> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scaleLinear();

  const key = svg.append("g").attr("class", "series-key");
  const layers = svg.append("g").attr("class", "stack-layers");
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
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Series, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);
    const animateAxis = animator(smooth && axesDrawn, duration);

    const n = data.x.length;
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

    // Stacked over the x positions; layer k is series k.
    const stacked = d3
      .stack<number, number>()
      .keys(d3.range(data.series.length))
      .value((i, k) => data.series[k].values[i] ?? 0)
      .offset(d3.stackOffsetDiverging)(d3.range(n));
    const lo = Math.min(0, d3.min(stacked, (l) => d3.min(l, (p) => p[0])) ?? 0);
    const hi = Math.max(0, d3.max(stacked, (l) => d3.max(l, (p) => p[1])) ?? 0);
    y.domain(lo === hi ? [0, 1] : [lo, hi]).nice();

    const left = valueAxisLeft(y, margin, opts.locale);
    yAxis.attr("transform", `translate(${left},0)`);
    const { band, axis, labels } = bandX(
      data,
      [left, size.width - margin],
      opts.locale,
    );

    // A group per series, keyed by name, and in it a piece per x.
    const groups = layers
      .selectAll<SVGGElement, d3.Series<number, number>>("g.stack-layer")
      .data(n ? stacked : [], (l) => data.series[l.key]?.name ?? l.key)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "stack-layer")
          .call((g) => fadeIn(g, smooth, duration)),
      )
      .attr("data-series", (l) => seriesColor(l.key));

    const pieces = groups
      .selectAll<SVGRectElement, Piece>("rect")
      .data(
        (l) =>
          l.map((p, i) => ({
            s: data.series[l.key],
            i,
            y0: p[0],
            y1: p[1],
          })),
        (p) => p.i,
      )
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "stack-piece")
          .attr("x", (p) => band(String(p.i))!)
          .attr("width", band.bandwidth())
          .attr("y", (p) => y(p.y0))
          .attr("height", 0)
          .call((r) => r.append("title")),
      );
    const format = amountFormat(opts);
    pieces
      .select("title")
      .text((p) => `${p.s.name}, ${labels[p.i]}: ${format(p.s.values[p.i])}`);
    animate(pieces)
      .attr("x", (p) => band(String(p.i))!)
      .attr("width", band.bandwidth())
      .attr("y", (p) => Math.min(y(p.y0), y(p.y1)))
      .attr("height", (p) => Math.abs(y(p.y0) - y(p.y1)));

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

export default stackedBar;
