// src/charts/series/ridgeline.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { valueFormat } from "@charts/format";
import { fadeIn, fadeName } from "@charts/motion";
import { lineX, seriesColor } from "./seriesParts";
import type { Series, SeriesLine } from "@charts/shapes";
import { textWidth } from "@charts/labelParts";

/** How many rows high the tallest ridge reaches, so ridges overlap. */
const overlap = 1.4;

/** Space between a row's name and the plot. */
const nameGap = 6;

/**
 * One row per series, in series order, each a filled ridge over the same
 * x, categories or dates, in its own color, with its name at the left of
 * its baseline. All ridges share one value scale, so heights compare, and
 * the tallest reaches up into the rows above. Values below zero count as
 * zero. Every ridge has its series' name and highest value as hover text.
 * New ridges fade in; the axis appears in place on load.
 */
const ridgeline: ChartFactory<Series> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const rows = d3.scaleBand<string>().paddingInner(0);
  const v = d3.scaleLinear();

  const ridges = svg.append("g").attr("class", "ridges");
  const xAxis = svg.append("g");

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
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
  }

  function render(data: Series, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (smooth ? s.transition().duration(duration) : s) as unknown as S;

    const n = data.x.length;
    // The names take the room at the left; the ridges have the rest.
    const longest = d3.max(data.series, (s) => textWidth(s.name)) ?? 0;
    const left = Math.min(
      size.width - margin,
      margin + (longest ? longest + nameGap : 0),
    );
    const x = lineX(data, [left, size.width - margin], opts.locale);

    // A row's baseline is the bottom of its band; the first row's ridge
    // has room above it for the overlap.
    const bottom = size.height - margin;
    const count = data.series.length;
    const step = (bottom - margin) / Math.max(1, count - 1 + overlap);
    rows
      .domain(data.series.map((s) => s.name))
      .range([margin + step * overlap - step, bottom]);
    const hi = d3.max(data.series, (s) => d3.max(s.values)) ?? 0;
    v.domain([0, hi > 0 ? hi : 1]).range([0, -step * overlap]);

    const base = (s: SeriesLine) => rows(s.name)! + rows.bandwidth();
    const ridge = (s: SeriesLine) =>
      d3
        .area<number>()
        .x((_, i) => x.at(i))
        .y0(0)
        .y1((value) => v(Math.max(0, value)))
        .curve(d3.curveMonotoneX)(s.values.slice(0, n)) ?? "";

    const groups = ridges
      .selectAll<SVGGElement, SeriesLine>("g.ridge")
      .data(n ? data.series : [], (s) => s.name)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "ridge")
          .attr("transform", (s) => `translate(0,${base(s)})`);
        g.append("path")
          .attr("class", "ridge-area")
          .attr("d", ridge)
          .call((p) => p.append("title"));
        g.append("text")
          .attr("class", "ridge-name")
          .attr("text-anchor", "end")
          .attr("dy", "-0.2em");
        g.call((s) => fadeIn(s, smooth, duration));
        return g;
      })
      .attr("data-series", (_, i) => seriesColor(i));
    const format = valueFormat(opts.locale);
    groups
      .select("path title")
      .text((s) => `${s.name}: up to ${format(d3.max(s.values) ?? 0)}`);
    groups
      .select("text")
      .attr("x", left - nameGap)
      .text((s) => s.name);
    animate(groups).attr("transform", (s) => `translate(0,${base(s)})`);
    animate(groups.select<SVGPathElement>("path")).attr("d", ridge);

    (axesDrawn ? animate(xAxis) : xAxis).call(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      x.axis as d3.Axis<any>,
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

export default ridgeline;
