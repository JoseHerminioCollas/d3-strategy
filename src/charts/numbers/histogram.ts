// src/charts/numbers/histogram.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import {
  drawScaleLabel,
  frameXUnit,
  labelEdge,
  yTitleRise,
} from "@charts/core/unit";
import { numberFormat } from "@charts/core/format";
import { animator } from "@charts/core/motion";
import {
  tickCount,
  withUnit,
  xTickSpacing,
  yTickSpacing,
} from "@charts/core/labelParts";

type HistogramOptions = ChartOptions & {
  /** Approximate number of bins. */
  thresholds: number;
  /** The y axis's title, such as "Count", written above the axis. */
  yLabel: string;
  /**
   * What one value and several are, such as ["day", "days"], for the hover
   * text's count.
   */
  valueNames: [string, string];
};

/** The space between neighboring bars, in the chart's units. */
const binGap = 2;

const histogram: ChartFactory<number[], HistogramOptions> = ({
  width,
  height,
  ...initial
}) => {
  // The root is an HTML element, so canvas or HTML overlays can be added later.
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();
  const y = d3.scaleLinear();

  const bars = svg
    .append("g")
    .attr("class", "bins")
    .attr("fill", "currentcolor");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");

  // The size the host gave, and what the unit under the axis leaves of it.
  let given: ChartSize = { width, height };
  let size = given;
  let opts: HistogramOptions = initial;
  let current: number[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: HistogramOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  // Everything that depends on size or margin lives here.
  function layout() {
    const { margin } = opts;
    size = frameXUnit(svg, given, opts);
    x.range([margin, size.width - margin]);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
    // The title sits above the axis's top tick, in the top margin.
    drawScaleLabel(svg, "axis-label", opts.yLabel, [
      labelEdge,
      margin - yTitleRise,
    ]);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration } = opts;
    // Animate when allowed and duration > 0; otherwise apply immediately (rule 12).
    const animate = animator(animated, duration);

    // The bins share the axis's nice domain and ticks, so they end where
    // the axis does: the largest value falls in the last bin, not in an
    // extra one past it.
    const [lo = 0, hi = 1] = d3.extent(data);
    x.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice(opts.thresholds);
    const [x0, x1] = x.domain();
    // A tick at the domain's end would start a bin of its own.
    const thresholds = x.ticks(opts.thresholds).filter((t) => t < x1);
    const bins = d3.bin().domain([x0, x1]).thresholds(thresholds)(data);
    const most = Math.max(1, d3.max(bins, (d) => d.length) ?? 1);
    y.domain([0, most]);

    const rects = bars
      .selectAll<SVGRectElement, d3.Bin<number, number>>("rect")
      .data(bins)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "bin")
          .attr("y", y(0))
          .attr("height", 0)
          .call((r) => r.append("title")),
      );
    // Each bin's range and count as hover text. A dash would be taken for
    // the minus of a negative value.
    const edge = numberFormat(x, opts.locale, opts.thresholds);
    const unit = withUnit(opts);
    rects
      .select("title")
      .text(
        (d) =>
          `${edge(d.x0!)}${d.x0! < 0 ? " to " : "–"}${edge(d.x1!)}${unit}: ${d.length} ${opts.valueNames[d.length === 1 ? 0 : 1]}`,
      );

    animate(rects)
      .attr("x", (d) => x(d.x0!) + binGap / 2)
      .attr("width", (d) => Math.max(0, x(d.x1!) - x(d.x0!) - binGap))
      .attr("y", (d) => y(d.length))
      .attr("height", (d) => y(0) - y(d.length));

    const xTicks = tickCount(x, xTickSpacing);
    animate(xAxis).call(
      d3
        .axisBottom(x)
        .ticks(xTicks)
        .tickFormat(numberFormat(x, opts.locale, xTicks)),
    );
    // Counts are whole: no more ticks than the fullest bin has values.
    const yTicks = Math.min(most, tickCount(y, yTickSpacing));
    animate(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, opts.locale, yTicks)),
    );
  }

  function update(data: number[], options?: HistogramOptions) {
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

export default histogram;
