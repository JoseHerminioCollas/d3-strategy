// src/charts/numbers/boxPlot.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawYUnit } from "@charts/core/unit";
import { amountFormat, numberFormat, valueFormat } from "@charts/core/format";
import { animator } from "@charts/core/motion";
import { tickCount, yTickSpacing } from "@charts/core/labelParts";

/** The numbers a box plot draws, from one list of values. */
type Summary = {
  q1: number;
  median: number;
  q3: number;
  /** The whisker ends: the furthest values within 1.5 IQR of the box. */
  lo: number;
  hi: number;
  /** Values beyond the whiskers. */
  outliers: number[];
};

/** The widest the box is drawn, in the chart's units. */
const maxBoxWidth = 80;

/** Radius of an outlier's dot. */
const outlierRadius = 3;

/** The values written beside the box, from top to bottom. */
const written = ["hi", "q3", "median", "q1", "lo"] as const;

/** What each written value is, in the box's hover text. */
const statName: Record<(typeof written)[number], string> = {
  hi: "Upper whisker",
  q3: "Upper quartile",
  median: "Median",
  q1: "Lower quartile",
  lo: "Lower whisker",
};

/** The least space between two written values' baselines. */
const valueSpacing = 11;

/** The space between the box and its written values. */
const valueGap = 12;

/**
 * Screen positions for labels that want to sit at `ys` (top to bottom),
 * moved as little as possible (least squares) so that no two are closer
 * than `spacing`. Subtracting i × spacing from the i-th target turns this
 * into making a list non-decreasing, which pooling adjacent values that are
 * out of order into their mean solves.
 */
function spread(ys: number[], spacing: number): number[] {
  const pools: { mean: number; count: number }[] = [];
  ys.forEach((y, i) => {
    pools.push({ mean: y - i * spacing, count: 1 });
    while (
      pools.length > 1 &&
      pools[pools.length - 2].mean > pools[pools.length - 1].mean
    ) {
      const b = pools.pop()!;
      const a = pools.pop()!;
      const count = a.count + b.count;
      pools.push({
        mean: (a.mean * a.count + b.mean * b.count) / count,
        count,
      });
    }
  });
  return pools
    .flatMap(({ mean, count }) => Array<number>(count).fill(mean))
    .map((z, i) => z + i * spacing);
}

/** Tukey's summary of the values: quartiles, whiskers and outliers. */
function summarize(data: number[]): Summary | null {
  const sorted = d3.sort(data.filter(Number.isFinite));
  if (!sorted.length) return null;
  const q1 = d3.quantileSorted(sorted, 0.25)!;
  const median = d3.quantileSorted(sorted, 0.5)!;
  const q3 = d3.quantileSorted(sorted, 0.75)!;
  const reach = 1.5 * (q3 - q1);
  const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
  return {
    q1,
    median,
    q3,
    lo: inside[0],
    hi: inside[inside.length - 1],
    outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
  };
}

/**
 * The spread of a list of numbers: a box from the first to the third
 * quartile with a line at the median, whiskers to the furthest values
 * within 1.5 times the box's height (Tukey's rule), and a dot for each
 * value beyond them. The whisker ends, quartiles and median are written
 * beside the box, moved apart where they would crowd, with a short line
 * from each to its place on the box.
 */
const boxPlot: ChartFactory<number[]> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scaleLinear();

  const plot = svg.append("g").attr("class", "box-plots");
  const outliers = svg.append("g").attr("class", "outliers");
  const values = svg.append("g").attr("class", "box-values");
  const yAxis = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: number[] = [];
  let destroyed = false;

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
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);

    const summary = summarize(data);
    const [lo = 0, hi = 1] = d3.extent(data);
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    // The box sits in the middle of the space right of the axis.
    const mid = (margin + size.width) / 2;
    const half = Math.min(maxBoxWidth, (size.width - 2 * margin) / 3) / 2;

    // One box, drawn only when there is data (rule 2).
    const box = plot
      .selectAll<SVGGElement, Summary>("g.box-plot")
      .data(summary ? [summary] : [])
      .join((enter) => {
        const g = enter.append("g").attr("class", "box-plot");
        g.append("line").attr("class", "whisker");
        g.append("line").attr("class", "whisker-cap lo");
        g.append("line").attr("class", "whisker-cap hi");
        g.append("rect").attr("class", "box");
        g.append("line").attr("class", "median");
        g.append("title");
        return g;
      });

    animate(box.select("line.whisker"))
      .attr("x1", mid)
      .attr("x2", mid)
      .attr("y1", (s) => y(s.lo))
      .attr("y2", (s) => y(s.hi));
    for (const end of ["lo", "hi"] as const) {
      animate(box.select(`line.whisker-cap.${end}`))
        .attr("x1", mid - half / 2)
        .attr("x2", mid + half / 2)
        .attr("y1", (s) => y(s[end]))
        .attr("y2", (s) => y(s[end]));
    }
    animate(box.select("rect.box"))
      .attr("x", mid - half)
      .attr("width", 2 * half)
      .attr("y", (s) => y(s.q3))
      .attr("height", (s) => y(s.q1) - y(s.q3));
    animate(box.select("line.median"))
      .attr("x1", mid - half)
      .attr("x2", mid + half)
      .attr("y1", (s) => y(s.median))
      .attr("y2", (s) => y(s.median));

    // The five numbers, each keyed by its name. A label moved away from its
    // value has a line back to it. The box's hover text names them all.
    const format = valueFormat(opts.locale);
    const amount = amountFormat(opts);
    box
      .select("title")
      .text((s) =>
        written.map((k) => `${statName[k]}: ${amount(s[k])}`).join("\n"),
      );
    const at = summary ? written.map((k) => y(summary[k])) : [];
    const placed = spread(at, valueSpacing);
    const right = mid + half;
    type Written = { key: (typeof written)[number]; at: number; y: number };
    const rows: Written[] = summary
      ? written.map((key, i) => ({ key, at: at[i], y: placed[i] }))
      : [];
    const row = values
      .selectAll<SVGGElement, Written>("g.box-value")
      .data(rows, (d) => d.key)
      .join((enter) => {
        const g = enter.append("g").attr("class", "box-value");
        g.append("line").attr("class", "box-value-leader");
        g.append("text").attr("dy", "0.35em");
        return g;
      });
    row
      .select("text")
      .text((d) => format(summary![d.key]))
      .attr("data-stat", (d) => d.key);
    animate(row.select("text"))
      .attr("x", right + valueGap)
      .attr("y", (d) => d.y);
    animate(row.select("line"))
      // From the end of the box, or of a whisker's cap, which is narrower.
      .attr("x1", (d) =>
        d.key === "lo" || d.key === "hi" ? mid + half / 2 + 2 : right + 2,
      )
      .attr("y1", (d) => d.at)
      .attr("x2", right + valueGap - 2)
      .attr("y2", (d) => d.y);

    // Outliers have no identity but their order, so they are keyed by it.
    const dots = outliers
      .selectAll<SVGCircleElement, number>("circle")
      .data(summary?.outliers ?? [])
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "outlier")
          .attr("r", outlierRadius)
          .attr("cx", mid)
          .attr("cy", (v) => y(v))
          .call((c) => c.append("title")),
      );
    dots.select("title").text((v) => `Outlier: ${amount(v)}`);
    animate(dots)
      .attr("cx", mid)
      .attr("cy", (v) => y(v));

    const yTicks = tickCount(y, yTickSpacing);
    animate(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, opts.locale, yTicks)),
    );
  }

  function update(data: number[], options?: ChartOptions) {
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

export default boxPlot;
