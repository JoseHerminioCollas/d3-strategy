// src/charts/series/multiLine.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawYUnit } from "@charts/core/unit";
import { numberFormat, amountFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import {
  nameSize,
  seriesColor,
  spreadApart,
  textWidth,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";
import { lineX, xLabels } from "./seriesParts";
import type { Series, SeriesLine } from "@charts/core/shapes";

/** Space between a line's end and its name. */
const nameGap = 6;

/** The least distance between two names at the right, one line of text. */
const nameStep = (nameSize * 6) / 5;

/** Radius of a value's dot. */
const dotRadius = 2.5;

/** Where a series' name is written: at the y of its last value, or moved. */
type Name = { line: SeriesLine; color: number; y: number };

type Dot = { s: SeriesLine; i: number };

/**
 * One line per series over the same x, categories or dates, each in its
 * own color, with its name written at its right end instead of a legend.
 * Names that would touch are moved apart. Every line has its name as hover
 * text, and every value a dot with the series, x and value. New lines fade
 * in; the axes appear in place on load.
 */
const multiLine: ChartFactory<Series> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scaleLinear();

  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const lines = svg.append("g").attr("class", "series-lines");
  const names = svg.append("g").attr("class", "series-names");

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
    drawYUnit(svg, opts.unit, margin);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: Series, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);
    const animateAxis = animator(smooth && axesDrawn, duration);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fade = (s: d3.Selection<any, any, any, any>) =>
      fadeIn(s, smooth, duration);

    // The names take the room at the right; the plot has the rest.
    const longest = d3.max(data.series, (s) => textWidth(s.name)) ?? 0;
    const right = Math.max(
      margin,
      size.width - margin - (longest ? longest + nameGap : 0),
    );
    const n = data.x.length;
    const x = lineX(data, [margin, right], opts.locale);

    const [lo = 0, hi = 1] = d3.extent(data.series.flatMap((s) => s.values));
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const line = (s: SeriesLine) =>
      d3.line<number>(
        (_, i) => x.at(i),
        (v) => y(v),
      )(s.values.slice(0, n)) ?? "";

    // One group per series, keyed by name, holding its line and dots.
    const groups = lines
      .selectAll<SVGGElement, SeriesLine>("g.series")
      .data(n ? data.series : [], (s) => s.name)
      .join((enter) => {
        const g = enter.append("g").attr("class", "series");
        g.append("path")
          .attr("class", "line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", line)
          .call((p) => p.append("title"));
        return g.call(fade);
      })
      .attr("data-series", (_, i) => seriesColor(i));
    groups.select("path.line title").text((s) => s.name);
    animate(groups.select<SVGPathElement>("path.line")).attr("d", line);

    const format = amountFormat(opts);
    const labels = xLabels(data, opts.locale);
    const dots = groups
      .selectAll<SVGCircleElement, Dot>("circle.series-dot")
      .data(
        (s) => s.values.slice(0, n).map((_, i) => ({ s, i })),
        (d) => d.i,
      )
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "series-dot")
          .attr("r", dotRadius)
          .attr("cx", (d) => x.at(d.i))
          .attr("cy", (d) => y(d.s.values[d.i]))
          .call((c) => c.append("title")),
      );
    dots
      .select("title")
      .text((d) => `${d.s.name}, ${labels[d.i]}: ${format(d.s.values[d.i])}`);
    animate(dots)
      .attr("cx", (d) => x.at(d.i))
      .attr("cy", (d) => y(d.s.values[d.i]));

    // Each name at the y of its line's last value, moved apart so no two
    // touch and all stay inside the plot.
    const [bottom, top] = y.range();
    const placed: Name[] = spreadApart(
      n
        ? data.series.map((s, i) => ({
            line: s,
            color: seriesColor(i),
            y: y(s.values[n - 1]),
          }))
        : [],
      top,
      bottom,
      nameStep,
    );
    const texts = names
      .selectAll<SVGTextElement, Name>("text")
      .data(placed, (d) => d.line.name)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "series-name")
          .attr("dy", "0.35em")
          .attr("x", right + nameGap)
          .attr("y", (d) => d.y)
          .call(fade),
      )
      .attr("data-series", (d) => d.color)
      .text((d) => d.line.name);
    animate(texts)
      .attr("x", right + nameGap)
      .attr("y", (d) => d.y);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    animateAxis(xAxis).call(x.axis as d3.Axis<any>);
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

export default multiLine;
