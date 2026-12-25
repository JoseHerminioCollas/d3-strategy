// src/charts/series/stackedArea.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawYUnit, yTitleRoom } from "@charts/core/unit";
import { amountFormat, numberFormat, valueAxisLeft } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import {
  drawKey,
  seriesColor,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";
import { lineX } from "./seriesParts";
import type { Series } from "@charts/core/shapes";

type StackedAreaOptions = ChartOptions & {
  /**
   * "none" stacks the series up from zero, on a value axis; "wiggle" is a
   * streamgraph: the stack flows about a moving middle, the widest series
   * inside, and the value axis is left out, since only thickness counts.
   */
  offset: "none" | "wiggle";
};

/** Space between the key and the plot. */
const keyGap = 10;

type Layer = d3.Series<number, number>;

/**
 * The series as areas stacked on each other over the same x, categories
 * or dates, each in its own color, named in a key above the plot. Values
 * below zero count as zero. Every area has its series' name as hover
 * text. New areas fade in; the axes appear in place on load.
 */
const stackedArea: ChartFactory<Series, StackedAreaOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const y = d3.scaleLinear();

  const key = svg.append("g").attr("class", "series-key");
  const areas = svg.append("g").attr("class", "stack-areas");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");

  let size: ChartSize = { width, height };
  let opts: StackedAreaOptions = initial;
  let current: Series = { x: [], series: [] };
  let destroyed = false;
  let axesDrawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: StackedAreaOptions) {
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
    const { duration, margin, offset } = opts;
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
    // A streamgraph writes no values, so it needs no unit.
    const unit = offset === "none" ? opts.unit : undefined;
    // Under the key, the unit is written on top of the value axis.
    const top =
      Math.max(margin, margin / 2 + keyHeight + keyGap) +
      (unit ? yTitleRoom : 0);
    drawYUnit(svg, unit, top);
    y.range([size.height - margin, top]);

    const wiggle = offset === "wiggle";
    const stacked = d3
      .stack<number, number>()
      .keys(d3.range(data.series.length))
      .value((i, k) => Math.max(0, data.series[k].values[i] ?? 0))
      .order(wiggle ? d3.stackOrderInsideOut : d3.stackOrderNone)
      .offset(wiggle ? d3.stackOffsetWiggle : d3.stackOffsetNone)(d3.range(n));
    const lo = d3.min(stacked, (l) => d3.min(l, (p) => p[0])) ?? 0;
    const hi = d3.max(stacked, (l) => d3.max(l, (p) => p[1])) ?? 0;
    y.domain(lo === hi ? [lo, lo + 1] : [lo, hi]);
    if (!wiggle) y.nice();
    const left = wiggle ? margin : valueAxisLeft(y, margin, opts.locale);
    const x = lineX(data, [left, size.width - margin], opts.locale);
    yAxis.attr("transform", `translate(${left},0)`);

    const area = d3
      .area<d3.SeriesPoint<number>>()
      .x((_, i) => x.at(i))
      .y0((p) => y(p[0]))
      .y1((p) => y(p[1]))
      .curve(d3.curveMonotoneX);

    const amount = amountFormat(opts);
    const paths = areas
      .selectAll<SVGPathElement, Layer>("path")
      .data(n ? stacked : [], (l) => data.series[l.key]?.name ?? l.key)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "stack-area")
          .attr("d", area)
          .call((p) => p.append("title"))
          .call((p) => fadeIn(p, smooth, duration)),
      )
      .attr("data-series", (l) => seriesColor(l.key));
    paths.select("title").text((l) => {
      const { name, values } = data.series[l.key];
      return `${name}: up to ${amount(d3.max(values) ?? 0)}`;
    });
    animate(paths).attr("d", area);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    animateAxis(xAxis).call(x.axis as d3.Axis<any>);
    // A streamgraph has no value axis: its middle moves, so only the
    // thickness of each stream means anything.
    if (wiggle) {
      yAxis.selectAll("*").remove();
    } else {
      const yTicks = tickCount(y, yTickSpacing);
      animateAxis(yAxis).call(
        d3
          .axisLeft(y)
          .ticks(yTicks)
          .tickFormat(numberFormat(y, opts.locale, yTicks)),
      );
    }
    if (n) axesDrawn = true;
  }

  function update(data: Series, options?: StackedAreaOptions) {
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

export default stackedArea;
