// src/charts/numbers/densityChart.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { frameXUnit } from "@charts/core/unit";
import { amountFormat, numberFormat } from "@charts/core/format";
import { animator } from "@charts/core/motion";
import { tickCount, xTickSpacing } from "@charts/core/labelParts";

/** The number of points the curve is drawn through. */
const samples = 100;

/** The length of a value's tick in the rug under the curve. */
const rugLength = 6;

/**
 * The bandwidth for a kernel density estimate of the values, by
 * Silverman's rule of thumb. All-equal values get a bandwidth of a tenth
 * of their size, or 1 for zeros.
 */
function bandwidth(sorted: number[]): number {
  const sd = d3.deviation(sorted) ?? 0;
  const iqr =
    (d3.quantileSorted(sorted, 0.75) ?? 0) -
    (d3.quantileSorted(sorted, 0.25) ?? 0);
  const spread = Math.min(sd, iqr / 1.34) || sd;
  if (spread > 0) return 0.9 * spread * sorted.length ** -0.2;
  return Math.abs(sorted[0] ?? 0) / 10 || 1;
}

/** The estimated density at x: the mean of a Gaussian at each value. */
const densityAt = (sorted: number[], h: number, x: number) =>
  d3.mean(sorted, (v) => Math.exp(-0.5 * ((x - v) / h) ** 2))! /
  (h * Math.sqrt(2 * Math.PI));

/**
 * A smooth curve of how a list of numbers is spread: a kernel density
 * estimate with a Gaussian kernel, its bandwidth from Silverman's rule. A
 * tick under the curve marks each value. The curve covers only the data's
 * range, from the smallest value to the largest, so it never suggests
 * values beyond it. The curve's height is relative, so only the value axis
 * is drawn.
 */
const densityChart: ChartFactory<number[]> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();
  const y = d3.scaleLinear();

  const curves = svg.append("g").attr("class", "densities");
  const rug = svg.append("g").attr("class", "rug");
  const xAxis = svg.append("g");

  // The size the host gave, and what the unit under the axis leaves of it.
  let given: ChartSize = { width, height };
  let size = given;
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
    size = frameXUnit(svg, given, opts);
    x.range([margin, size.width - margin]);
    // The rug sits between the curve's base and the axis.
    y.range([size.height - margin - rugLength - 2, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    rug.attr("transform", `translate(0,${size.height - margin - rugLength})`);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const animate = animator(animated, duration);

    const sorted = d3.sort(data.filter(Number.isFinite));
    const h = bandwidth(sorted);
    const lo = sorted[0] ?? 0;
    const hi = sorted[sorted.length - 1] ?? 1;
    x.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();
    // The curve runs from the smallest value to the largest; values that
    // are all equal have no range, so it spans the axis instead.
    const [x0, x1] = lo === hi ? x.domain() : [lo, hi];
    // Always the same number of points, so the curve can morph between data.
    const curve: [number, number][] = sorted.length
      ? d3
          .range(samples)
          .map((i) => x0 + ((x1 - x0) * i) / (samples - 1))
          .map((v) => [v, densityAt(sorted, h, v)])
      : [];
    y.domain([0, d3.max(curve, (p) => p[1]) || 1]);

    const area = d3
      .area<[number, number]>()
      .x((p) => x(p[0]))
      .y0(y(0))
      .y1((p) => y(p[1]))
      .curve(d3.curveBasis);
    const line = area.lineY1();

    // One curve, drawn only when there is data (rule 2).
    const shapes = curves
      .selectAll<SVGGElement, [number, number][]>("g.density-shape")
      .data(curve.length ? [curve] : [])
      .join((enter) => {
        const g = enter.append("g").attr("class", "density-shape");
        g.append("path").attr("class", "density").attr("d", area);
        g.append("path")
          .attr("class", "density-line")
          .attr("fill", "none")
          .attr("d", line);
        g.append("title");
        return g;
      });
    // The curve's hover text: how many values it is drawn from, and their
    // range; each rug tick's, its value.
    const amount = amountFormat(opts);
    shapes
      .select("title")
      .text(
        () =>
          `${sorted.length} ${sorted.length === 1 ? "value" : "values"}, from ${amount(lo)} to ${amount(hi)}`,
      );
    animate(shapes.select<SVGPathElement>("path.density")).attr("d", area);
    animate(shapes.select<SVGPathElement>("path.density-line")).attr("d", line);

    // Values have no identity but their order, so the ticks are keyed by it.
    const ticks = rug
      .selectAll<SVGLineElement, number>("line")
      .data(data.filter(Number.isFinite))
      .join((enter) =>
        enter
          .append("line")
          .attr("class", "rug-tick")
          .attr("y2", rugLength)
          .attr("x1", (v) => x(v))
          .attr("x2", (v) => x(v))
          .call((l) => l.append("title")),
      );
    ticks.select("title").text((v) => amount(v));
    animate(ticks)
      .attr("x1", (v) => x(v))
      .attr("x2", (v) => x(v));

    const xTicks = tickCount(x, xTickSpacing);
    animate(xAxis).call(
      d3
        .axisBottom(x)
        .ticks(xTicks)
        .tickFormat(numberFormat(x, opts.locale, xTicks)),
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
    given = next;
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

export default densityChart;
