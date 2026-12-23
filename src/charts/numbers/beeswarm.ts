// src/charts/numbers/beeswarm.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { numberFormat, valueFormat } from "@charts/core/format";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";
import { tickCount, xTickSpacing } from "@charts/core/labelParts";

/** Radius of a value's dot. */
const dotRadius = 4;

/** Space kept between neighboring dots. */
const dotGap = 1;

/**
 * Offsets from the centre line for dots at the given x positions, so that
 * no two dots overlap: each dot, from left to right, takes the offset
 * closest to the line that clears every dot placed before it.
 */
function dodge(xs: number[], spacing: number): number[] {
  const order = d3.range(xs.length).sort((a, b) => xs[a] - xs[b]);
  const ys = new Array<number>(xs.length);
  const placed: number[] = [];
  for (const i of order) {
    // Only dots less than one spacing to the left can touch this one.
    const near = placed.filter((j) => xs[i] - xs[j] < spacing);
    const clears = (y: number) =>
      near.every(
        (j) => (xs[i] - xs[j]) ** 2 + (y - ys[j]) ** 2 >= spacing ** 2 - 1e-6,
      );
    // Candidates: on the line, or just touching a nearby dot above or below.
    const candidates = [0];
    for (const j of near) {
      const rise = Math.sqrt(Math.max(0, spacing ** 2 - (xs[i] - xs[j]) ** 2));
      candidates.push(ys[j] + rise, ys[j] - rise);
    }
    ys[i] = candidates
      .filter(clears)
      .reduce((best, y) =>
        Math.abs(y) < Math.abs(best) ||
        (Math.abs(y) === Math.abs(best) && y < best)
          ? y
          : best,
      );
    placed.push(i);
  }
  return ys;
}

/**
 * One dot per value, placed along a value axis and pushed up or down just
 * far enough to clear the others, so the swarm's height shows where values
 * bunch together.
 */
const beeswarm: ChartFactory<number[]> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();

  const dots = svg.append("g").attr("class", "points");
  const xAxis = svg.append("g");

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
    x.range([margin, size.width - margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

    const values = data.filter(Number.isFinite);
    const [lo = 0, hi = 1] = d3.extent(values);
    x.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const xs = values.map((v) => x(v));
    const ys = dodge(xs, 2 * dotRadius + dotGap);
    const centre = size.height / 2;
    const place = (i: number) => `translate(${xs[i]},${centre + ys[i]})`;

    // Values have no identity but their order, so the dots are keyed by it.
    const circles = dots
      .selectAll<SVGCircleElement, number>("circle")
      .data(values)
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "point")
          .attr("r", dotRadius)
          .attr("transform", (_, i) => place(i))
          .call((c) => c.append("title"))
          .call(fade),
      );
    // Each dot's value as hover text.
    const format = valueFormat(opts.locale);
    circles.select("title").text((v) => format(v));
    animate(circles).attr("transform", (_, i) => place(i));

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
    size = next;
    root.selectAll("*").interrupt().interrupt(fadeName);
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

export default beeswarm;
