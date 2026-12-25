// src/charts/numbers/beeswarm.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { frameXUnit } from "@charts/core/unit";
import { amountFormat, numberFormat } from "@charts/core/format";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";
import { tickCount, xTickSpacing } from "@charts/core/labelParts";

/** Radius of a value's dot, when the swarm has room for it. */
const dotRadius = 4;

/** The smallest radius dots shrink to, so they can still be seen. */
const leastRadius = 0.75;

/** Space kept between neighboring dots, as a fraction of the radius. */
const dotGap = 0.25;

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
 * The largest dots, up to dotRadius, whose swarm stays within `room` above
 * and below the centre line, and their offsets from it. A swarm's height
 * grows faster than its dots, so each try shrinks them by the square root
 * of the overflow, and by a twentieth at least.
 */
function fitSwarm(xs: number[], room: number) {
  let r = dotRadius;
  for (;;) {
    const ys = dodge(xs, (2 + dotGap) * r);
    const reach = r + (d3.max(ys, Math.abs) ?? 0);
    if (reach <= room || r <= leastRadius) return { r, ys };
    const shrink = Math.sqrt(Math.max(0, room) / reach);
    r = Math.max(leastRadius, r * Math.min(0.95, shrink));
  }
}

/**
 * One dot per value, placed along a value axis and pushed up or down just
 * far enough to clear the others, so the swarm's height shows where values
 * bunch together. With many values the dots shrink, so the swarm stays
 * clear of the axis.
 */
const beeswarm: ChartFactory<number[]> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();

  const dots = svg.append("g").attr("class", "points");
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
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

    const values = data.filter(Number.isFinite);
    const [lo = 0, hi = 1] = d3.extent(values);
    x.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const xs = values.map((v) => x(v));
    const centre = size.height / 2;
    const { r, ys } = fitSwarm(xs, centre - margin);
    const place = (i: number) => `translate(${xs[i]},${centre + ys[i]})`;

    // Values have no identity but their order, so the dots are keyed by it.
    const circles = dots
      .selectAll<SVGCircleElement, number>("circle")
      .data(values)
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "point")
          .attr("r", r)
          .attr("transform", (_, i) => place(i))
          .call((c) => c.append("title"))
          .call(fade),
      );
    // Each dot's value as hover text.
    circles.select("title").text(amountFormat(opts));
    animate(circles)
      .attr("transform", (_, i) => place(i))
      .attr("r", r);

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
