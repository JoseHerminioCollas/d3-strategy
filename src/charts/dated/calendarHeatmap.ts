// src/charts/dated/calendarHeatmap.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { valueFormat } from "@charts/core/format";
import type { DatedValue } from "@charts/core/shapes";
import {
  drawLevelKey,
  levelCount,
  levelKeyRoom,
  levelKeyWidth,
} from "@charts/core/labelParts";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";

/** Space between day cells, as a fraction of a cell. */
const cellGap = 0.1;

/** Room above the cells for month names, in the chart's units. */
const monthRoom = 14;

/** Room left of the cells for weekday names, in the chart's units. */
const weekdayRoom = 26;

/** The rows that are named, by day of the week (0 is Sunday). */
const namedWeekdays = [1, 3, 5];

/** A Sunday, from which the weekday names are formatted. */
const aSunday = new Date(2024, 0, 7);

const keyOf = (d: DatedValue) => d.date.getTime();

/**
 * One square per day, a column per week (Sunday at the top) and a row per
 * weekday, colored by the day's value. The colors come from CSS by the
 * level, 1 to levelCount, that the chart puts in `data-level` (rule 9).
 * Each month's name is written above the week it starts in, and Monday,
 * Wednesday and Friday are named beside their rows, in the locale's
 * language. A key under the last weeks gives the five levels between the
 * smallest and largest values. Each day has its date and value as hover
 * text.
 */
const calendarHeatmap: ChartFactory<DatedValue[]> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const days = plot.append("g").attr("class", "days");
  const months = plot.append("g").attr("class", "months");
  const weekdays = plot.append("g").attr("class", "weekdays");
  const key = plot.append("g");

  const level = d3.scaleQuantize<number>().range(d3.range(1, levelCount + 1));

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: DatedValue[], animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

    const sorted = d3.sort(data, keyOf);
    const first = sorted[0]?.date ?? new Date(0);
    const last = sorted[sorted.length - 1]?.date ?? first;
    const firstWeek = d3.timeWeek.floor(first);
    const weeks = d3.timeWeek.count(firstWeek, last) + 1;

    // The largest square cell that fits every week across and 7 days down,
    // with the calendar centred in the space left.
    const cell = Math.max(
      0,
      Math.min(
        (size.width - 2 * margin - weekdayRoom) / weeks,
        (size.height - 2 * margin - monthRoom - levelKeyRoom) / 7,
      ),
    );
    const side = cell * (1 - cellGap);
    plot.attr(
      "transform",
      `translate(${(size.width - weeks * cell + weekdayRoom) / 2},${
        (size.height - 7 * cell + monthRoom - levelKeyRoom) / 2
      })`,
    );
    const col = (date: Date) => d3.timeWeek.count(firstWeek, date);
    const place = (d: DatedValue) =>
      `translate(${col(d.date) * cell},${d.date.getDay() * cell})`;

    const [lo = 0, hi = 1] = d3.extent(sorted, (d) => d.value);
    level.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]);

    const dayName = new Intl.DateTimeFormat(opts.locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const format = valueFormat(opts.locale);

    // The key, its right end under the last day's column, or from the
    // weekday names if the calendar is narrower than the key.
    const ends: [string, string] = [format(lo), format(hi)];
    const keyAt = () =>
      `translate(${Math.max(
        -weekdayRoom,
        (weeks - 1) * cell + side - levelKeyWidth(ends),
      )},${7 * cell + levelKeyRoom / 2})`;
    drawLevelKey(key, ends);
    key.attr("display", sorted.length ? null : "none");
    // Drawn first in place, fading in with the days; then it moves.
    if (key.attr("transform") === null) key.attr("transform", keyAt).call(fade);
    else animate(key).attr("transform", keyAt);

    // Keyed by date, so a day keeps its node when its value changes.
    const cells = days
      .selectAll<SVGRectElement, DatedValue>("rect")
      .data(sorted, keyOf)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "day")
          .attr("transform", place)
          .call((r) => r.append("title"))
          .call(fade),
      )
      .attr("data-level", (d) => level(d.value));
    cells
      .select("title")
      .text((d) => `${dayName.format(d.date)}: ${format(d.value)}`);
    animate(cells)
      .attr("transform", place)
      .attr("width", side)
      .attr("height", side);

    // A month's name goes above the week that has its first day; the month
    // the data starts in is named above the first week.
    const monthName = new Intl.DateTimeFormat(opts.locale, { month: "short" });
    const starts = sorted.length
      ? d3.timeMonth
          .range(d3.timeMonth.ceil(first), d3.timeDay.offset(last, 1))
          .filter((m) => +m !== +first)
      : [];
    // The month the data starts in is named only if it has room before the
    // next month's name.
    if (sorted.length && (!starts.length || col(starts[0]) - col(first) >= 2))
      starts.unshift(first);
    const names = months
      .selectAll<SVGTextElement, Date>("text")
      .data(starts, (m) => `${m.getFullYear()}-${m.getMonth()}`)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "month-label")
          .attr("dy", "-0.4em")
          .attr("x", (m) => col(m) * cell),
      )
      .text((m) => monthName.format(m));
    animate(names).attr("x", (m) => col(m) * cell);

    // Weekday names beside their rows, only when there are days to name.
    const weekdayName = new Intl.DateTimeFormat(opts.locale, {
      weekday: "short",
    });
    const rows = weekdays
      .selectAll<SVGTextElement, number>("text")
      .data(sorted.length ? namedWeekdays : [])
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "weekday-label")
          .attr("text-anchor", "end")
          .attr("dy", "0.35em")
          .attr("x", -4)
          .attr("y", (day) => day * cell + side / 2),
      )
      .text((day) => weekdayName.format(d3.timeDay.offset(aSunday, day)));
    animate(rows).attr("y", (day) => day * cell + side / 2);
  }

  function update(data: DatedValue[], options?: ChartOptions) {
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

export default calendarHeatmap;
