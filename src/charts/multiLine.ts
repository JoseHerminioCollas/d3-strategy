// src/charts/multiLine.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import { dateFormat, numberFormat, valueFormat } from "./format";
import type { Series, SeriesLine } from "./shapes";
import { textWidth } from "./treeParts";

/** The number of series colors in the CSS palette (`--chart-series-1..8`). */
const seriesColors = 8;

/** Space between a line's end and its name. */
const nameGap = 6;

/** The least distance between two names at the right, one line of text. */
const nameStep = 12;

/** The least room, in pixels, for one date label on the x axis. */
const tickSpacing = 70;

/** The least space between two category labels on the x axis. */
const labelGap = 4;

/** Where a series' name is written: at the y of its last value, or moved. */
type Name = { line: SeriesLine; y: number };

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

  const time = d3.scaleTime();
  const band = d3.scalePoint<string>().padding(0.3);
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
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
  }

  function render(data: Series, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (smooth ? s.transition().duration(duration) : s) as unknown as S;
    const animateAxis = (axis: typeof xAxis) =>
      axesDrawn ? animate(axis) : axis;
    // New lines fade in, in a transition of their own name, so the move
    // doesn't cancel it.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fadeIn = (s: d3.Selection<any, any, any, any>) => {
      if (!smooth) return;
      s.attr("opacity", 0)
        .transition("fade")
        .duration(duration)
        .attr("opacity", 1);
    };

    // The names take the room at the right; the plot has the rest.
    const longest = d3.max(data.series, (s) => textWidth(s.name)) ?? 0;
    const right = Math.max(
      margin,
      size.width - margin - (longest ? longest + nameGap : 0),
    );
    const dated = data.x[0] instanceof Date;
    const xs = data.x as (string | Date)[];
    let px: (i: number) => number;
    if (dated) {
      const dates = data.x as Date[];
      const [start, end] = d3.extent(dates);
      time
        .domain(start && end ? [start, end] : [new Date(0), new Date(1)])
        .range([margin, right]);
      px = (i) => time(dates[i]);
    } else {
      band.domain(data.x as string[]).range([margin, right]);
      px = (i) => band((data.x as string[])[i])!;
    }

    const all = data.series.flatMap((s) => s.values);
    const [lo = 0, hi = 1] = d3.extent(all);
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();

    const color = (_: SeriesLine, i: number) => (i % seriesColors) + 1;
    const line = (s: SeriesLine) =>
      d3.line<number>(
        (_, i) => px(i),
        (v) => y(v),
      )(s.values.slice(0, xs.length)) ?? "";

    // One group per series, keyed by name, holding its line and dots.
    const groups = lines
      .selectAll<SVGGElement, SeriesLine>("g.series")
      .data(xs.length ? data.series : [], (s) => s.name)
      .join((enter) => {
        const g = enter.append("g").attr("class", "series");
        g.append("path")
          .attr("class", "line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", line)
          .call((p) => p.append("title"));
        return g.call(fadeIn);
      })
      .attr("data-series", color);
    groups.select("path.line title").text((s) => s.name);
    animate(groups.select<SVGPathElement>("path.line")).attr("d", line);

    const format = valueFormat(opts.locale);
    const xName = (i: number) =>
      dated ? dateFormat(opts.locale)(xs[i] as Date) : (xs[i] as string);
    type Dot = { s: SeriesLine; i: number };
    const dots = groups
      .selectAll<SVGCircleElement, Dot>("circle.series-dot")
      .data(
        (s) => s.values.slice(0, xs.length).map((_, i) => ({ s, i })),
        (d) => d.i,
      )
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "series-dot")
          .attr("r", 2.5)
          .attr("cx", (d) => px(d.i))
          .attr("cy", (d) => y(d.s.values[d.i]))
          .call((c) => c.append("title")),
      );
    dots
      .select("title")
      .text((d) => `${d.s.name}, ${xName(d.i)}: ${format(d.s.values[d.i])}`);
    animate(dots)
      .attr("cx", (d) => px(d.i))
      .attr("cy", (d) => y(d.s.values[d.i]));

    // Each name at the y of its line's last value, then moved apart, down
    // and then up, so no two are closer than a line of text and all stay
    // inside the plot.
    const last = xs.length - 1;
    const placed: Name[] = d3.sort(
      last < 0
        ? []
        : data.series.map((s) => ({ line: s, y: y(s.values[last]) })),
      (n) => n.y,
    );
    const [bottom, top] = y.range();
    for (let i = 1; i < placed.length; i++) {
      placed[i].y = Math.max(placed[i].y, placed[i - 1].y + nameStep);
    }
    for (let i = placed.length - 1; i >= 0; i--) {
      const limit =
        i === placed.length - 1 ? bottom : placed[i + 1].y - nameStep;
      placed[i].y = Math.max(top, Math.min(placed[i].y, limit));
    }
    const index = new Map(data.series.map((s, i) => [s.name, i]));
    const texts = names
      .selectAll<SVGTextElement, Name>("text")
      .data(placed, (n) => n.line.name)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "series-name")
          .attr("dy", "0.35em")
          .attr("x", right + nameGap)
          .attr("y", (n) => n.y)
          .call(fadeIn),
      )
      .attr("data-series", (n) => color(n.line, index.get(n.line.name)!))
      .text((n) => n.line.name);
    animate(texts)
      .attr("x", right + nameGap)
      .attr("y", (n) => n.y);

    // Dates: about one per tickSpacing pixels. Categories: every k-th, k
    // as small as lets the longest fit.
    if (dated) {
      const tickCount = Math.max(2, Math.floor((right - margin) / tickSpacing));
      animateAxis(xAxis).call(
        d3
          .axisBottom(time)
          .ticks(tickCount)
          .tickFormat(dateFormat(opts.locale)),
      );
    } else {
      const widest = d3.max(xs as string[], (x) => textWidth(x)) ?? 0;
      const every = Math.max(1, Math.ceil((widest + labelGap) / band.step()));
      animateAxis(xAxis).call(
        d3
          .axisBottom(band)
          .tickSizeOuter(0)
          .tickValues(band.domain().filter((_, i) => i % every === 0)),
      );
    }
    animateAxis(yAxis).call(
      d3.axisLeft(y).tickFormat(numberFormat(y, opts.locale)),
    );
    if (xs.length) axesDrawn = true;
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
    root.selectAll("*").interrupt().interrupt("fade");
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default multiLine;
