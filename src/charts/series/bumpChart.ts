// src/charts/series/bumpChart.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { valueFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import { lineX, xLabels } from "./seriesParts";
import type { Series, SeriesLine } from "@charts/core/shapes";
import { seriesColor, textWidth } from "@charts/core/labelParts";

/** Space between a line's end and its name. */
const nameGap = 8;

/** Radius of a rank's dot, and the least it shrinks to when crowded. */
const dotRadius = 4;
const dotRadiusMin = 2;

/** Lines are named at both ends if each x then keeps this much room. */
const minStep = 2 * dotRadius + 2;

type Ranked = { s: SeriesLine; k: number; ranks: number[] };
type Dot = { r: Ranked; i: number };
type Name = { r: Ranked; side: "start" | "end" };

/**
 * For each series, the rank of its value at each x (1 for the largest),
 * ties going to the series listed first.
 */
export function ranksOf(data: Series): number[][] {
  const ranks = data.series.map(() => [] as number[]);
  data.x.forEach((_, i) => {
    const order = d3.range(data.series.length);
    order.sort(
      (a, b) =>
        (data.series[b].values[i] ?? 0) - (data.series[a].values[i] ?? 0) ||
        a - b,
    );
    order.forEach((k, rank) => (ranks[k][i] = rank + 1));
  });
  return ranks;
}

/**
 * The series ranked at each x, categories or dates: each series is a line
 * from rank to rank, in its own color, with its name at both ends, or only
 * at the right in a narrow chart, so a rise or fall is a crossing. Rank 1, the largest value, is at the top.
 * Every dot has the series, x, rank and value as hover text. New lines
 * fade in; the axis appears in place on load.
 */
const bumpChart: ChartFactory<Series> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scalePoint<number>().padding(0.5);

  const lines = svg.append("g").attr("class", "bump-lines");
  const names = svg.append("g").attr("class", "bump-names");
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
    y.range([margin, size.height - margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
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

    const n = data.x.length;
    // Names at both ends take room on both sides; where that would crowd
    // the dots, only the right ends are named.
    const room = (d3.max(data.series, (s) => textWidth(s.name)) ?? 0) + nameGap;
    const right = size.width - margin - room;
    const gaps = Math.max(1, n - 1);
    const bothEnds = (right - margin - room) / gaps >= minStep;
    const left = bothEnds ? margin + room : margin;
    const x = lineX(data, [left, Math.max(left, right)], opts.locale);
    const radius = Math.max(
      dotRadiusMin,
      Math.min(dotRadius, (0.35 * (right - left)) / gaps),
    );
    y.domain(d3.range(1, data.series.length + 1));

    const ranks = ranksOf(data);
    const ranked: Ranked[] = n
      ? data.series.map((s, k) => ({ s, k, ranks: ranks[k] }))
      : [];
    const line = (r: Ranked) =>
      d3
        .line<number>()
        .x((_, i) => x.at(i))
        .y((rank) => y(rank)!)
        .curve(d3.curveBumpX)(r.ranks) ?? "";

    const groups = lines
      .selectAll<SVGGElement, Ranked>("g.bump")
      .data(ranked, (r) => r.s.name)
      .join((enter) => {
        const g = enter.append("g").attr("class", "bump");
        g.append("path")
          .attr("class", "line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", line);
        return g.call(fade);
      })
      .attr("data-series", (r) => seriesColor(r.k));
    animate(groups.select<SVGPathElement>("path")).attr("d", line);

    const format = valueFormat(opts.locale);
    const labels = xLabels(data, opts.locale);
    const dots = groups
      .selectAll<SVGCircleElement, Dot>("circle")
      .data(
        (r) => r.ranks.map((_, i) => ({ r, i })),
        (d) => d.i,
      )
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "series-dot")
          .attr("r", radius)
          .attr("cx", (d) => x.at(d.i))
          .attr("cy", (d) => y(d.r.ranks[d.i])!)
          .call((c) => c.append("title")),
      );
    dots
      .select("title")
      .text(
        (d) =>
          `${d.r.s.name}, ${labels[d.i]}: rank ${d.r.ranks[d.i]} (${format(d.r.s.values[d.i])})`,
      );
    animate(dots)
      .attr("r", radius)
      .attr("cx", (d) => x.at(d.i))
      .attr("cy", (d) => y(d.r.ranks[d.i])!);

    // Each name beside its line's first and last dot.
    const ends: Name[] = ranked.flatMap((r) => [
      ...(bothEnds ? [{ r, side: "start" as const }] : []),
      { r, side: "end" as const },
    ]);
    const nameX = (e: Name) =>
      e.side === "start" ? x.at(0) - nameGap : x.at(n - 1) + nameGap;
    const nameY = (e: Name) => y(e.r.ranks[e.side === "start" ? 0 : n - 1])!;
    const texts = names
      .selectAll<SVGTextElement, Name>("text")
      .data(ends, (e) => `${e.r.s.name}|${e.side}`)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "series-name")
          .attr("dy", "0.35em")
          .attr("text-anchor", (e) => (e.side === "start" ? "end" : "start"))
          .attr("x", nameX)
          .attr("y", nameY)
          .call(fade),
      )
      .attr("data-series", (e) => seriesColor(e.r.k))
      .text((e) => e.r.s.name);
    animate(texts).attr("x", nameX).attr("y", nameY);

    animateAxis(xAxis).call(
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

export default bumpChart;
